import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  ArrowLeft, Play, Pause, Check, CheckCircle2, 
  RotateCcw, BookOpen, Volume2, ChevronRight, ChevronLeft, 
  HelpCircle, XCircle, Link2, CheckSquare, X, Highlighter 
} from 'lucide-react';
import { AulaItem } from '@/data/aulasInterativasCatalogoCompleto';
import { AulaData, SlideItem } from '@/types/aulaInterativa';
import { loadAulaData, formatNarracaoParaHtml } from '@/utils/aulaDataLoader';
import { haptic } from '@/lib/nativeHaptics';
import { supabase } from '@/integrations/supabase/client';
import { getLocalAulaProgress, saveLocalAulaProgress } from '@/lib/aprenderProgressoStorage';
import { salvarProgressoSupabase } from '@/services/aulasSyncService';
import { useSubscription } from '@/hooks/useSubscription';
import { isAulaInterativaLocked } from '@/lib/freemiumRules';
import { FreemiumUpgradeSheet } from '@/components/subscription/FreemiumUpgradeSheet';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import {
  EtapaCompletar,
  EtapaVerdadeiroFalso,
  EtapaLigarTermos,
  EtapaLinhaDoTempo,
  EtapaMapaMental,
  EtapaDesafio,
  EtapaComparador
} from './EtapasInterativas';

interface PlayerAulaNativoProps {
  aula: AulaItem;
  disciplinaNome: string;
  corDestaque: string;
  etapaInicial?: number;
  onVoltar: () => void;
  onConcluir: (totalEtapas: number) => void;
  onProgresso?: (etapaAtual: number, totalEtapas: number) => void;
}

function highlightFraseInHtml(html: string, frase: string): string {
  if (!frase || frase.trim().length < 4) return html;

  const cleanFrase = frase.trim();
  const escaped = cleanFrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                            .replace(/\s+/g, '\\s+');

  try {
    const reg = new RegExp(`(${escaped})`, 'i');
    if (reg.test(html)) {
      return html.replace(reg, '<mark class="karaoke-grifo">$1</mark>');
    }
  } catch {}

  // Testar sem o ponto final ou pontuação terminal (que muitas vezes fica adjacente a tags HTML)
  const semPonto = cleanFrase.replace(/[.!?]+$/, '').trim();
  if (semPonto.length >= 4) {
    const escapedSemPonto = semPonto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    try {
      const reg = new RegExp(`(${escapedSemPonto})`, 'i');
      if (reg.test(html)) {
        return html.replace(reg, '<mark class="karaoke-grifo">$1</mark>');
      }
    } catch {}
  }

  // Match flexível: aceita tags HTML internas como <b>, <span>, <i> e pontuação adjacente
  try {
    const tokens = (semPonto || cleanFrase).match(/[\w\u00C0-\u017F]+|[^\s\w\u00C0-\u017F]+/g) || [];
    if (tokens.length >= 2) {
      const pattern = tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:<[^>]+>|\\s)*');
      const regFlex = new RegExp(`(${pattern})`, 'i');
      if (regFlex.test(html)) {
        return html.replace(regFlex, '<mark class="karaoke-grifo">$1</mark>');
      }
    }
  } catch {}

  return html;
}

// Seletor resiliente da melhor voz nativa em Português do Brasil
let cachedBrazilianVoice: SpeechSynthesisVoice | null = null;

function resolveBestBrazilianVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  if (cachedBrazilianVoice) return cachedBrazilianVoice;

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  // 1. Procurar vozes nativas pt-BR de alta fidelidade
  const ptBr = voices.filter(v => v.lang === 'pt-BR' || v.lang === 'pt_BR');
  if (ptBr.length > 0) {
    const neural = ptBr.find(v => 
      /google|natural|neural|maria|luciana|francisca|felipe|antonio|online/i.test(v.name)
    );
    cachedBrazilianVoice = neural || ptBr[0];
    return cachedBrazilianVoice;
  }

  // 2. Fallback para qualquer voz em português
  const anyPt = voices.find(v => v.lang.toLowerCase().startsWith('pt'));
  if (anyPt) {
    cachedBrazilianVoice = anyPt;
    return cachedBrazilianVoice;
  }

  return null;
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedBrazilianVoice = null;
    resolveBestBrazilianVoice();
  };
}

function getSlideNarracaoText(slide?: SlideItem): string {
  if (!slide) return '';
  if (slide.narr && slide.narr.trim().length > 0) return slide.narr.trim();
  if (slide.intro && slide.intro.trim().length > 0) return slide.intro.trim();
  if (slide.texto && slide.texto.trim().length > 0) return slide.texto.trim();
  if (slide.corpo && slide.corpo.trim().length > 0) {
    const clean = slide.corpo.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean.length > 0) return clean;
  }
  if (slide.frente && slide.verso) {
    return `${slide.frente}. Resposta: ${slide.verso}`;
  }
  if (slide.questao) {
    const opts = (slide.opcoes || []).map((o, i) => `Opção ${i + 1}: ${o}`).join('. ');
    return `${slide.questao}. ${opts}`;
  }
  if (slide.titulo && slide.titulo.trim().length > 0) {
    return slide.titulo.trim();
  }
  return '';
}

export function PlayerAulaNativo({
  aula,
  disciplinaNome,
  corDestaque,
  etapaInicial,
  onVoltar,
  onConcluir,
  onProgresso
}: PlayerAulaNativoProps) {
  const { isPremium, loading: subLoading } = useSubscription();
  const [aulaData, setAulaData] = useState<AulaData | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [idx, setIdx] = useState(etapaInicial !== undefined ? etapaInicial : 0);
  const [navDir, setNavDir] = useState<1 | -1>(1);
  const shouldReduceMotion = useReducedMotion();
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});

  // Estados de Áudio e Karaokê
  const [tocando, setTocando] = useState(false);
  const [duracao, setDuracao] = useState(0);
  const [velocidade, setVelocidade] = useState<number>(1);
  const [karaIdx, setKaraIdx] = useState(-1);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [usandoTts, setUsandoTts] = useState(false);
  const ttsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [modalGrifoAberto, setModalGrifoAberto] = useState(false);
  const [grifoAulaAtivo, setGrifoAulaAtivo] = useState(true);
  const [grifoGlobalAtivo, setGrifoGlobalAtivo] = useState(() => {
    try {
      return localStorage.getItem('aulas_grifo_global_desativado') !== 'true';
    } catch {
      return true;
    }
  });

  // O grifo está ativo se não foi desativado globalmente nem nesta aula
  const grifoAtivo = grifoGlobalAtivo && grifoAulaAtivo;

  const [respostaSelecionada, setRespostaSelecionada] = useState<number | null>(null);
  const [respostaConfirmada, setRespostaConfirmada] = useState(false);
  const [flashcardVirado, setFlashcardVirado] = useState(false);
  const [cartasReveladas, setCartasReveladas] = useState<Record<number, boolean>>({});
  const [pontoAtivo, setPontoAtivo] = useState<number>(0);
  const [parSelecionadoL, setParSelecionadoL] = useState<number | null>(null);
  const [paresConectados, setParesConectados] = useState<Record<number, number>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  // Cores e tema dinâmicos por disciplina sobre base grafite limpa (#09090B)
  const tema = useMemo(() => {
    const base = {
      bg: '#09090B',
      headerBg: 'rgba(9, 9, 11, 0.92)',
      headerBorder: 'rgba(255, 255, 255, 0.07)',
      footerBg: 'rgba(17, 17, 20, 0.94)',
    };
    switch (aula.disciplinaId) {
      case 'administrativo':
        return {
          ...base,
          destaque: '#d9a00a',
          accentGradient: 'linear-gradient(135deg, #d9a00a, #b45309)',
        };
      case 'constitucional':
        return {
          ...base,
          destaque: '#22c55e',
          accentGradient: 'linear-gradient(135deg, #22c55e, #15803d)',
        };
      case 'trabalho':
        return {
          ...base,
          destaque: '#a855f7',
          accentGradient: 'linear-gradient(135deg, #a855f7, #7e22ce)',
        };
      case 'penal':
      default:
        return {
          ...base,
          destaque: '#fb7185',
          accentGradient: 'linear-gradient(135deg, #e11d48, #be123c)',
        };
    }
  }, [aula.disciplinaId]);

  // Carregar dados da aula e restaurar ponto de parada
  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setIdx(etapaInicial !== undefined ? etapaInicial : 0);
    setTocando(false);
    setImgErrors({});

    loadAulaData(aula).then(async (data) => {
      if (ativo) {
        setAulaData(data);
        setCarregando(false);

        // Se uma etapa inicial foi explicitamente solicitada (ex: Laboratório), respeita ela
        if (etapaInicial !== undefined) {
          setIdx(etapaInicial);
          return;
        }

        // Restaurar onde parou (IndexedDB + Supabase)
        try {
          const salvo = await getLocalAulaProgress(aula.id);
          if (salvo && salvo.currentIdx > 0 && salvo.currentIdx < (data.slides?.length || 1) && !salvo.concluida) {
            setIdx(salvo.currentIdx);
          }
        } catch (e) {
          console.warn('Erro ao restaurar progresso da aula:', e);
        }
      }
    });

    return () => {
      ativo = false;
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [aula.id]);

  const slides = aulaData?.slides || [];
  const total = slides.length || 1;
  const slideAtual: SlideItem | undefined = slides[idx];
  const isQuestao = slideAtual?.tipo === 'Questão' || slideAtual?.tipo === 'Questão de banca' || Boolean(slideAtual?.opcoes);
  const isFlashcard = slideAtual?.tipo === 'Flashcard';
  const isInterativo = Boolean(
    isQuestao || 
    isFlashcard || 
    slideAtual?.tipo === 'Karaokê' || 
    slideAtual?.tipo === 'Ligar termos' || 
    slideAtual?.tipo === 'Verdadeiro ou falso' || 
    slideAtual?.tipo === 'Completar' || 
    slideAtual?.tipo === 'Linha do tempo' ||
    slideAtual?.tipo === 'Mapa mental' ||
    slideAtual?.tipo === 'Comparador' ||
    slideAtual?.tipo === 'Desafio' ||
    slideAtual?.tipo === 'Explorar' ||
    slideAtual?.tipo === 'Toque e revele' ||
    Boolean(slideAtual?.pares && slideAtual.pares.length > 0) || 
    Boolean(slideAtual?.partes && slideAtual.partes.length > 0) ||
    Boolean(slideAtual?.afirmacoes && slideAtual.afirmacoes.length > 0) ||
    Boolean(slideAtual?.cartas && slideAtual.cartas.length > 0) ||
    Boolean(slideAtual?.marcos && slideAtual.marcos.length > 0) ||
    Boolean(slideAtual?.ramos && slideAtual.ramos.length > 0) ||
    Boolean(slideAtual?.frases && slideAtual.frases.length > 0)
  );

  // Lista de URLs candidatas de áudio da etapa atual (multi-path R2: assets/audio/ e audio/)
  const candidateAudioUrls = useMemo(() => {
    const list: string[] = [];
    const numStr = String(idx + 1).padStart(2, '0');
    const baseFolder = (aulaData?.urlJsonR2 || aula.urlJsonR2 || aulaData?.urlHtmlR2 || aula.urlHtmlR2 || '')
      .replace(/\/(?:aula\.json|aula\.html).*$/, '');

    // 1. URL explícita no slide
    if (slideAtual?.audioUrl && slideAtual.audioUrl.startsWith('http')) {
      list.push(slideAtual.audioUrl);
    }

    // 2. Audio relativo configurado no slide
    if (slideAtual?.audio && baseFolder) {
      if (slideAtual.audio.startsWith('http')) list.push(slideAtual.audio);
      else list.push(`${baseFolder}/${slideAtual.audio.replace(/^\//, '')}`);
    }

    // 3. AudioBaseUrl declarada na aula
    if (aulaData?.audioBaseUrl) {
      let b = aulaData.audioBaseUrl;
      if (!b.startsWith('http') && baseFolder) {
        b = `${baseFolder}/${b.replace(/^\//, '')}`;
      }
      list.push(`${b}${numStr}.mp3`);
    }

    // 4. Convenções do Cloudflare R2
    if (baseFolder) {
      list.push(`${baseFolder}/assets/audio/s${numStr}.mp3`);
      list.push(`${baseFolder}/audio/s${numStr}.mp3`);
      list.push(`${baseFolder}/assets/audio/s${idx + 1}.mp3`);
      list.push(`${baseFolder}/audio/s${idx + 1}.mp3`);
    }

    return Array.from(new Set(list));
  }, [slideAtual?.audioUrl, slideAtual?.audio, aulaData?.audioBaseUrl, aulaData?.urlJsonR2, aulaData?.urlHtmlR2, aula.urlJsonR2, aula.urlHtmlR2, idx]);

  // URL do áudio MP3 ativo (nulo caso esteja em modo TTS nativo)
  const currentAudioSrc = useMemo(() => {
    if (usandoTts || candidateAudioUrls.length === 0) return null;
    return candidateAudioUrls[candidateIdx] || null;
  }, [usandoTts, candidateAudioUrls, candidateIdx]);

  // URL da imagem cinematográfica da etapa atual
  const imagemUrl = useMemo(() => {
    // Se a imagem desta etapa falhou anteriormente ao carregar (404), não exibe
    if (imgErrors[idx]) return null;

    // 1. Imagem direta com URL absoluta
    if (slideAtual?.imgUrl && slideAtual.imgUrl.startsWith('http')) {
      // Se for a mesma URL da capa da aula e estamos em etapa posterior (idx > 0), não repete
      if (slideAtual.imgUrl === aula.capaUrl && idx > 0) {
        return null;
      }
      return slideAtual.imgUrl;
    }

    const baseFolder = (aulaData?.urlJsonR2 || aula.urlJsonR2 || aulaData?.urlHtmlR2 || aula.urlHtmlR2 || '')
      .replace(/\/(?:aula\.json|aula\.html).*$/, '');

    if (slideAtual?.imgUrl && baseFolder) {
      if (slideAtual.imgUrl.startsWith('assets/')) {
        return `${baseFolder}/${slideAtual.imgUrl}`;
      }
      if (slideAtual.imgUrl.startsWith('http')) {
        if (slideAtual.imgUrl === aula.capaUrl && idx > 0) return null;
        return slideAtual.imgUrl;
      }
    }

    if (slideAtual?.img && baseFolder) {
      if (slideAtual.img === 'capa') {
        // A capa só deve aparecer no slide 0 (abertura da aula)
        return idx === 0 ? (aula.capaUrl || `${baseFolder}/assets/img/capa.webp`) : null;
      }
      const cleanImg = slideAtual.img.replace(/\.(?:webp|jpg|png)$/, '');
      return `${baseFolder}/assets/img/${cleanImg}.webp`;
    }

    if (aulaData?.imagens && slideAtual?.img && aulaData.imagens[slideAtual.img]) {
      const imgFromMap = aulaData.imagens[slideAtual.img];
      if (slideAtual.img === 'capa' && idx > 0) {
        return null;
      }
      if (imgFromMap.startsWith('assets/') && baseFolder) {
        return `${baseFolder}/${imgFromMap}`;
      }
      return imgFromMap;
    }

    // A capa da aula SÓ é exibida na etapa de abertura (slide 0).
    // Nas demais etapas (idx > 0), NUNCA repetir a capa da aula como fallback genérico.
    if (idx === 0) {
      return aula.capaUrl || null;
    }

    return null;
  }, [slideAtual?.imgUrl, slideAtual?.img, aulaData?.urlJsonR2, aulaData?.urlHtmlR2, aulaData?.imagens, aula.urlJsonR2, aula.urlHtmlR2, aula.capaUrl, idx, imgErrors]);

  // Informar progresso ao componente pai sem disparar loops de re-render
  const onProgressoRef = useRef(onProgresso);
  useEffect(() => {
    onProgressoRef.current = onProgresso;
  }, [onProgresso]);

  useEffect(() => {
    if (onProgressoRef.current && total > 0) {
      onProgressoRef.current(idx + 1, total);
    }
  }, [idx, total]);

  // Sentenças da narração para sincronizar o karaokê
  const frasesNarr = useMemo(() => {
    if (slideAtual?.frases && slideAtual.frases.length > 0) {
      return slideAtual.frases;
    }
    const text = slideAtual?.narr || '';
    if (!text) return [];
    const matches = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
    return matches && matches.length > 0 ? matches.map(s => s.trim()) : [text.trim()];
  }, [slideAtual?.narr, slideAtual?.frases]);

  // Faixas temporais ponderadas proporcionalmente ao tamanho e pausas reais da fala
  const faixasKaraoke = useMemo(() => {
    if (!frasesNarr || frasesNarr.length === 0) return [];
    
    // Cada frase consome tempo ponderado por caracteres e pausas naturais
    const pesos = frasesNarr.map(f => {
      const clean = f.trim();
      const baseChars = Math.max(6, clean.length);
      const pontuacaoFinal = /[.!?]$/.test(clean) ? 5 : 2;
      const virgulas = (clean.match(/[,;]/g) || []).length * 2;
      const doisPontos = (clean.match(/[:]/g) || []).length * 3;
      return baseChars + pontuacaoFinal + virgulas + doisPontos;
    });

    const totalPeso = pesos.reduce((acc, p) => acc + p, 0);
    const ranges: { start: number; end: number }[] = [];
    let acumulado = 0;

    for (let i = 0; i < frasesNarr.length; i++) {
      const startRatio = acumulado / totalPeso;
      acumulado += pesos[i];
      const endRatio = acumulado / totalPeso;
      ranges.push({ start: startRatio, end: endRatio });
    }

    return ranges;
  }, [frasesNarr]);

  // HTML com o Grifo Leve e Elegante por cima na frase ativa (respeita a chavinha de ativar/desativar)
  const htmlComGrifo = useMemo(() => {
    // Etapas interativas têm renderização própria e não devem duplicar narração embaixo
    if (isInterativo) return '';

    let rawHtml = slideAtual?.corpo || '';
    if (!rawHtml.trim() && (slideAtual?.narr || slideAtual?.intro)) {
      rawHtml = formatNarracaoParaHtml(slideAtual?.narr || slideAtual?.intro || '', slideAtual?.titulo);
    }
    if (!rawHtml.trim()) return '';

    // Eliminar tags de marcas d'água quebradas/relativas que causam risco vertical na tela
    rawHtml = rawHtml.replace(/<img[^>]*class=["'][^"']*wm[^"']*["'][^>]*>/gi, '');

    if (!grifoAtivo || !tocando || karaIdx < 0 || !frasesNarr[karaIdx]) {
      return rawHtml;
    }
    return highlightFraseInHtml(rawHtml, frasesNarr[karaIdx]);
  }, [slideAtual?.corpo, slideAtual?.narr, slideAtual?.intro, slideAtual?.titulo, slideAtual?.tipo, isFlashcard, isQuestao, grifoAtivo, tocando, karaIdx, frasesNarr]);

  // Verifica se o título do slide deve receber o grifo inicial quando a narração começa nele
  const isTituloAtivo = useMemo(() => {
    if (!grifoAtivo || !tocando || karaIdx < 0 || !frasesNarr[karaIdx] || !slideAtual?.titulo) return false;
    const fNorm = frasesNarr[karaIdx].toLowerCase().replace(/[^a-záàâãéèêíïóôõöúçñ0-9]/g, ' ').trim();
    const tNorm = slideAtual.titulo.toLowerCase().replace(/[^a-záàâãéèêíïóôõöúçñ0-9]/g, ' ').trim();
    return fNorm.length > 3 && (fNorm.includes(tNorm) || tNorm.includes(fNorm));
  }, [grifoAtivo, tocando, karaIdx, frasesNarr, slideAtual?.titulo]);

  // Formatação inteligente do Kicker para eliminar redundâncias visuais
  const kickerFormatado = useMemo(() => {
    if (!slideAtual) return '';
    const raw = (slideAtual.kicker || '').trim();
    if (!raw || raw.toLowerCase() === 'conteúdo' || raw.toLowerCase() === 'conteudo') {
      if (isQuestao) return 'Fixação Ativa';
      if (isFlashcard) return 'Memorização Ativa';
      if (slideAtual.bloco) return `Bloco ${slideAtual.bloco}`;
      return `Etapa ${idx + 1} de ${total}`;
    }

    if (isQuestao) {
      const temaSub = raw.replace(/^QUESTÃO\s*\d*\s*·\s*/i, '').trim();
      return temaSub && !/^QUESTÃO/i.test(temaSub) 
        ? `Fixação Ativa · ${temaSub}`
        : 'Fixação Ativa';
    }

    if (isFlashcard) {
      const temaSub = raw.replace(/^FLASHCARD\s*\d*\s*·\s*/i, '').trim();
      return temaSub && !/^FLASHCARD/i.test(temaSub)
        ? `Memorização Ativa · ${temaSub}`
        : 'Memorização Ativa';
    }

    return raw;
  }, [slideAtual, isQuestao, isFlashcard, idx, total]);

  // Verificar se o H1 é redundante com o kicker (ex: 'Questão 1' ou 'Flashcard 1')
  const isTituloRedundante = useMemo(() => {
    if (!slideAtual?.titulo) return false;
    const t = slideAtual.titulo.trim();
    if (isQuestao && /^Questão\s*\d*$/i.test(t)) return true;
    if (isFlashcard && /^Flashcard\s*\d*$/i.test(t)) return true;
    return false;
  }, [slideAtual?.titulo, isQuestao, isFlashcard]);

  // Limpar timer de karaokê durante síntese de voz nativa
  const limparKaraokeTtsTimer = () => {
    if (ttsIntervalRef.current) {
      clearInterval(ttsIntervalRef.current);
      ttsIntervalRef.current = null;
    }
  };

  // Sincronizar grifo/karaokê visual mesmo quando a narração utiliza a voz nativa brasileira
  const iniciarKaraokeTtsTimer = (duracaoEstimadaSeg: number) => {
    limparKaraokeTtsTimer();
    if (!faixasKaraoke || faixasKaraoke.length === 0) return;
    const startTime = Date.now();
    ttsIntervalRef.current = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      const pos = Math.min(1, elapsed / duracaoEstimadaSeg);
      const foundIdx = faixasKaraoke.findIndex(r => pos >= r.start && pos < r.end);
      if (foundIdx !== -1) {
        setKaraIdx(foundIdx);
      } else if (pos >= 1) {
        setKaraIdx(faixasKaraoke.length - 1);
      }
    }, 100);
  };

  // Narração resiliente via Síntese de Voz Nativa em Português do Brasil (100% de cobertura)
  const speakSlideNarracao = (isAutoAdvance = false) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setTocando(false);
      return;
    }

    limparKaraokeTtsTimer();
    window.speechSynthesis.cancel();

    const text = getSlideNarracaoText(slideAtual);
    if (!text) {
      setTocando(false);
      return;
    }

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    const voice = resolveBestBrazilianVoice();
    if (voice) {
      utter.voice = voice;
    }
    utter.rate = 1.05 * velocidade;

    const estimatedSeconds = Math.max(2, (text.length / 15) / (1.05 * velocidade));
    setDuracao(estimatedSeconds);

    utter.onstart = () => {
      setTocando(true);
      iniciarKaraokeTtsTimer(estimatedSeconds);
    };

    utter.onend = () => {
      limparKaraokeTtsTimer();
      setTocando(false);
      if (!isInterativo && idx < total - 1) {
        setIdx(prev => prev + 1);
      }
    };

    utter.onerror = (err) => {
      limparKaraokeTtsTimer();
      console.warn('Síntese de voz nativa encerrada ou cancelada:', err);
      setTocando(false);
    };

    window.speechSynthesis.speak(utter);
  };

  // Tratamento resiliente de erro de áudio (404 / rede): tenta o próximo path ou ativa TTS
  const handleAudioError = (e?: any) => {
    if (candidateIdx + 1 < candidateAudioUrls.length) {
      console.log(`Tentando próximo candidato de áudio (#${candidateIdx + 1}): ${candidateAudioUrls[candidateIdx + 1]}`);
      setCandidateIdx(prev => prev + 1);
    } else {
      // Todos os arquivos MP3 candidatos no R2 foram testados e falharam ou não existem nessa aula
      console.log('Todos os MP3 candidatos falharam. Ativando voz nativa em português brasileiro (TTS).');
      setUsandoTts(true);
      if (tocando) {
        speakSlideNarracao(false);
      }
    }
  };

  // Quando o índice de candidatos avança para testar caminhos alternativos do R2
  useEffect(() => {
    if (candidateIdx > 0 && candidateAudioUrls[candidateIdx] && audioRef.current && !usandoTts) {
      const nextSrc = candidateAudioUrls[candidateIdx];
      audioRef.current.src = nextSrc;
      audioRef.current.load();
      audioRef.current.playbackRate = velocidade;
      if (tocando) {
        audioRef.current.play()
          .then(() => setTocando(true))
          .catch((err) => {
            console.log(`Candidato #${candidateIdx} (${nextSrc}) falhou, avançando:`, err);
            handleAudioError(err);
          });
      }
    }
  }, [candidateIdx]);

  // Resetar estados ao mudar de etapa e iniciar autoplay contínuo
  useEffect(() => {
    setDuracao(0);
    setKaraIdx(-1);
    setRespostaSelecionada(null);
    setRespostaConfirmada(false);
    setFlashcardVirado(false);
    setCartasReveladas({});
    setPontoAtivo(0);
    setParSelecionadoL(null);
    setParesConectados({});
    setCandidateIdx(0);
    setUsandoTts(false);
    limparKaraokeTtsTimer();

    // SEMPRE rolar para o topo absoluto do conteúdo ao passar a página
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);

    // Cancelar qualquer síntese de voz residual
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const wasPlaying = tocando || (audioRef.current ? !audioRef.current.paused : false);

    // Se temos arquivos candidatos de áudio MP3 no R2
    if (candidateAudioUrls.length > 0 && audioRef.current) {
      const targetSrc = candidateAudioUrls[0];
      if (audioRef.current.src !== targetSrc) {
        audioRef.current.src = targetSrc;
        audioRef.current.load();
      }
      audioRef.current.playbackRate = velocidade;

      // Autoplay contínuo apenas se o usuário já estava no fluxo com áudio ativo
      if (wasPlaying) {
        const playPromise = audioRef.current.play();
        if (playPromise) {
          playPromise
            .then(() => setTocando(true))
            .catch((err) => {
              console.log('Play inicial no slide falhou, tentando fallback:', err);
              handleAudioError(err);
            });
        }
      }
    } else if (wasPlaying) {
      // Sem MP3 mas estava tocando: continua tocando com voz nativa!
      setUsandoTts(true);
      speakSlideNarracao(true);
    } else {
      setTocando(false);
    }
  }, [idx, candidateAudioUrls, total, isInterativo, velocidade]);

  // Sincronização em Nuvem (Supabase) e Persistência Local (IndexedDB)
  useEffect(() => {
    if (!aulaData || total <= 0) return;
    const isConcluida = idx === total - 1;
    saveLocalAulaProgress(aula.id, idx, total, isConcluida);

    // 1. Sincroniza na tabela oficial de trilhas (onde aula_id aceita string/slug como "penal-27-01")
    void salvarProgressoSupabase({
      aula,
      etapaAtual: idx + 1,
      aulaTerminada: isConcluida,
      flashcardsRevisados: false,
      questoesPraticadas: false,
    }).catch(() => {});

    // 2. Se for um UUID legado, atualiza também a tabela legada aprender_progresso_aula
    if (UUID_REGEX.test(aula.id)) {
      void (async () => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            await supabase.from('aprender_progresso_aula').upsert({
              user_id: user.id,
              aula_id: aula.id,
              blocos_concluidos: idx + 1,
              total_perguntas: total,
              tempo_ms: 0,
              concluida_em: isConcluida ? new Date().toISOString() : null,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id,aula_id' });
          }
        } catch {
          // Silencioso se offline
        }
      })();
    }
  }, [idx, total, aula.id, aulaData]);

  // Preload da próxima etapa (Imagem + Áudio) para Latência 0ms
  useEffect(() => {
    if (!slides || slides.length === 0) return;
    const proxIdx = idx + 1;
    if (proxIdx < total) {
      const proxSlide = slides[proxIdx];
      // Preload da imagem
      const proxImg = proxSlide?.imgUrl || (aulaData?.imagens && proxSlide?.img ? aulaData.imagens[proxSlide.img] : null);
      if (proxImg) {
        const img = new Image();
        img.src = proxImg;
      }
      // Preload do áudio
      const baseFolder = (aulaData?.urlJsonR2 || aula.urlJsonR2 || aulaData?.urlHtmlR2 || aula.urlHtmlR2 || '')
        .replace(/\/(?:aula\.json|aula\.html).*$/, '');
      let nextAudioUrl: string | null = null;
      if (aulaData?.audioBaseUrl) {
        let b = aulaData.audioBaseUrl;
        if (!b.startsWith('http') && baseFolder) {
          b = `${baseFolder}/${b.replace(/^\//, '')}`;
        }
        nextAudioUrl = `${b}${String(proxIdx + 1).padStart(2, '0')}.mp3`;
      } else if (baseFolder) {
        nextAudioUrl = `${baseFolder}/assets/audio/s${String(proxIdx + 1).padStart(2, '0')}.mp3`;
      }
      if (nextAudioUrl) {
        const a = new Audio();
        a.preload = 'auto';
        a.src = nextAudioUrl;
      }
    }
  }, [idx, slides, total, aulaData?.audioBaseUrl, aulaData?.urlJsonR2, aulaData?.urlHtmlR2, aula.urlJsonR2, aula.urlHtmlR2, aulaData?.imagens]);

  // Alternar velocidade de reprodução da narração (1.0x, 1.25x, 1.5x, 2.0x)
  const velocidades = [1, 1.25, 1.5, 2];
  const alternarVelocidade = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    haptic.selection();
    const nextIdx = (velocidades.indexOf(velocidade) + 1) % velocidades.length;
    const novaVel = velocidades[nextIdx];
    setVelocidade(novaVel);
    if (audioRef.current) {
      audioRef.current.playbackRate = novaVel;
    }
    if (usandoTts && tocando) {
      speakSlideNarracao(false);
    }
  };

  // Alternar estado do Grifo da Narração (Ligar direto ou abrir modal com 2 opções de desativação)
  const handleToggleGrifoClick = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (grifoAtivo) {
      haptic.light();
      setModalGrifoAberto(true);
    } else {
      haptic.selection();
      setGrifoAulaAtivo(true);
      setGrifoGlobalAtivo(true);
      try {
        localStorage.removeItem('aulas_grifo_global_desativado');
      } catch {}
    }
  };

  // Metadados do áudio: define a duração exata assim que o arquivo é reconhecido
  const handleLoadedMetadata = () => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      setDuracao(audioRef.current.duration);
    }
  };

  // Sincronização do Karaokê em tempo real com compensação de timing precisa
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const cur = audioRef.current.currentTime;
    const realDur = (Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0)
      ? audioRef.current.duration
      : duracao;

    if (realDur > 0 && realDur !== duracao) {
      setDuracao(realDur);
    }

    if (faixasKaraoke.length > 0 && realDur > 0) {
      // Offset de antecipação fino: +0.08s para sincronia perceptual perfeita com o início da fala
      const pos = Math.max(0, (cur + 0.08) / realDur);
      const foundIdx = faixasKaraoke.findIndex(r => pos >= r.start && pos < r.end);
      if (foundIdx !== -1) {
        setKaraIdx(foundIdx);
      } else if (pos >= 1) {
        setKaraIdx(faixasKaraoke.length - 1);
      }
    }
  };

  const handleAudioEnded = () => {
    setTocando(false);
    // Em etapas interativas (Flashcards, Questões, Karaokê, etc.), JAMAIS avança sozinho!
    // O aluno decide quando quer avançar clicando em "Próximo".
    if (!isInterativo && idx < total - 1) {
      setIdx(prev => prev + 1);
    }
  };

  const toggleAudio = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    haptic.light();

    if (tocando) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      limparKaraokeTtsTimer();
      setTocando(false);
      return;
    }

    // Se estiver em modo TTS ou sem candidatos MP3 no R2, fala direto com a voz nativa brasileira
    if (usandoTts || candidateAudioUrls.length === 0) {
      setUsandoTts(true);
      speakSlideNarracao(false);
      return;
    }

    if (audioRef.current && currentAudioSrc) {
      if (audioRef.current.src !== currentAudioSrc) {
        audioRef.current.src = currentAudioSrc;
        audioRef.current.load();
      }
      audioRef.current.playbackRate = velocidade;
      audioRef.current.play()
        .then(() => setTocando(true))
        .catch((err) => {
          console.warn('Erro ao reproduzir narração em áudio MP3, tentando fallback:', err);
          handleAudioError(err);
        });
    } else {
      setUsandoTts(true);
      speakSlideNarracao(false);
    }
  };

  const avancarEtapa = () => {
    if (idx < total - 1) {
      haptic.light();
      setNavDir(1);
      setIdx(prev => prev + 1);
    } else {
      haptic.success();
      onConcluir(total);
    }
  };

  const voltarEtapa = () => {
    if (idx > 0) {
      haptic.light();
      setNavDir(-1);
      setIdx(prev => prev - 1);
    }
  };

  // Atalhos de teclado no PC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        avancarEtapa();
      } else if (e.key === 'ArrowLeft') {
        voltarEtapa();
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleAudio();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [idx, total, tocando]);

  // Gestos de Touch (Swipe no celular)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isInterativo) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isInterativo) {
      touchStartXRef.current = null;
      touchStartYRef.current = null;
      return;
    }
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
    const diffY = e.changedTouches[0].clientY - touchStartYRef.current;
    if (Math.abs(diffX) > 60 && Math.abs(diffX) > Math.abs(diffY) * 1.5) {
      if (diffX < 0) {
        avancarEtapa(); // swipe esquerda -> próximo
      } else {
        voltarEtapa(); // swipe direita -> anterior
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const formatTempo = (seg: number) => {
    const m = Math.floor(seg / 60);
    const s = Math.floor(seg % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!subLoading && isAulaInterativaLocked(aula, undefined, isPremium)) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#0D0D0D] flex flex-col items-center justify-center text-white p-6">
        <FreemiumUpgradeSheet
          open
          onClose={onVoltar}
          title="Aulas Interativas Exclusivas Prime"
          description="No plano gratuito você tem acesso às 2 primeiras aulas de cada matéria. Assine para liberar todas."
          limitHint="2 aulas liberadas por matéria"
        />
      </div>
    );
  }

  if (carregando) {
    return (
      <div 
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center text-white space-y-4"
        style={{ backgroundColor: tema.bg, paddingBottom: 'calc(2rem + var(--sai-bottom, env(safe-area-inset-bottom, 24px)))' }}
      >
        <div 
          className="w-12 h-12 rounded-full border-4 border-white/20 border-t-white animate-spin" 
          style={{ borderTopColor: tema.destaque }} 
        />
        <p className="text-sm font-bold uppercase tracking-widest text-zinc-400">Carregando aula...</p>
      </div>
    );
  }

  const isUltimaEtapa = idx === total - 1;

  return (
    <div 
      className="fixed inset-0 z-[100] flex flex-col w-screen h-screen text-white select-none overflow-hidden"
      style={{ backgroundColor: tema.bg }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Estilos CSS da Tipografia Padrão do HTML e Grifo Leve */}
      <style>{`
        @keyframes imgZoomInSlow {
          0% {
            transform: scale(1.15);
            opacity: 0.88;
          }
          100% {
            transform: scale(1.0);
            opacity: 1;
          }
        }
        .img-zoom-in {
          animation: imgZoomInSlow 2.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }

        @keyframes pageTurnSmooth {
          0% {
            opacity: 0;
            transform: translateX(20px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateX(0) scale(1.0);
          }
        }
        .animate-page-turn {
          animation: pageTurnSmooth 0.38s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }

        .aula-html-tipografia {
          font-family: "Source Sans 3", system-ui, -apple-system, "Segoe UI", sans-serif;
          color: #f8edef;
          font-size: 16.5px;
          line-height: 1.62;
        }
        .aula-html-tipografia p {
          font-size: 16.5px;
          line-height: 1.62;
          margin: 0 0 14px;
          color: #f8edef;
        }
        .aula-html-tipografia p.lead {
          font-size: 17.5px;
          color: #fdf3f4;
          line-height: 1.65;
          font-weight: 400;
        }
        .aula-html-tipografia b, 
        .aula-html-tipografia strong {
          color: #e9cd6d;
          font-weight: 700;
        }
        .aula-html-tipografia p b,
        .aula-html-tipografia ul.tight li b,
        .aula-html-tipografia .box p b,
        .aula-html-tipografia .fimbloco li b {
          color: #e9cd6d;
          font-weight: 700;
        }
        .aula-html-tipografia .term {
          color: ${tema.destaque};
          font-weight: 700;
        }
        .aula-html-tipografia h1,
        .aula-html-tipografia .covertitle {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 28px;
          line-height: 1.15;
          margin: 6px 0 6px;
          font-weight: 800;
          color: #ffffff;
        }
        .aula-html-tipografia h2 {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 25px;
          line-height: 1.22;
          margin: 0 0 12px;
          font-weight: 700;
          color: #ffffff;
        }
        .aula-html-tipografia h3 {
          font-family: "Playfair Display", Georgia, serif;
          font-weight: 700;
          color: #ffffff;
        }
        .aula-html-tipografia .kicker {
          color: ${tema.destaque};
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 2.2px;
          text-transform: uppercase;
          margin: 0 0 6px;
        }
        .aula-html-tipografia .kicker::before {
          content: "◆";
          font-size: 8px;
          vertical-align: 2px;
          margin-right: 7px;
          color: #d4af37;
        }
        .aula-html-tipografia .coverrule {
          height: 3px;
          width: 72px;
          border-radius: 99px;
          margin: 12px 0 16px;
          background: linear-gradient(90deg, ${tema.destaque}, #d4af37);
        }
        .aula-html-tipografia .chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin: 14px 0 8px;
        }
        .aula-html-tipografia .chip {
          border: 1px solid rgba(212, 175, 55, 0.35);
          color: #e9cd6d;
          border-radius: 99px;
          padding: 6px 14px;
          font-size: 13.5px;
          font-weight: 600;
          background: rgba(212, 175, 55, 0.08);
        }
        .aula-html-tipografia .viarow {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          background: #250d14;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          padding: 13px 14px;
          margin: 12px 0;
        }
        .aula-html-tipografia .viarow h3 {
          margin: 2px 0 3px;
          font-size: 17px;
          font-weight: 700;
          color: #ffffff;
        }
        .aula-html-tipografia .viarow p {
          margin: 0;
          font-size: 15px;
          color: #c9a7ad;
          line-height: 1.5;
        }
        .aula-html-tipografia .vianum {
          flex: 0 0 auto;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 1.5px solid ${tema.destaque};
          color: ${tema.destaque};
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: "Playfair Display", Georgia, serif;
          font-weight: 700;
          font-size: 16px;
        }
        .aula-html-tipografia .box {
          background: #2e1219;
          border: 1px solid rgba(212, 175, 55, 0.3);
          border-radius: 14px;
          padding: 14px 16px;
          margin: 14px 0;
        }
        .aula-html-tipografia .box .blabel {
          color: ${tema.destaque};
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 1.8px;
          margin: 0 0 6px;
          text-transform: uppercase;
        }
        .aula-html-tipografia .box p {
          margin: 0;
          font-size: 15.5px;
          color: #f8edef;
        }
        .aula-html-tipografia .box p + p {
          margin-top: 8px;
        }
        .aula-html-tipografia .box.exemplo {
          position: relative;
          overflow: hidden;
        }
        .aula-html-tipografia .box.exemplo .wm,
        .aula-html-tipografia .wm,
        .aula-html-tipografia img.wm {
          display: none !important;
        }
        .aula-html-tipografia .box.exemplo .wm_disabled {
          position: absolute;
          top: 0;
          right: 0;
          width: 74%;
          height: 100%;
          object-fit: cover;
          opacity: 0.15;
          mix-blend-mode: screen;
          pointer-events: none;
          -webkit-mask-image: linear-gradient(to left, #000 40%, transparent 96%);
          mask-image: linear-gradient(to left, #000 40%, transparent 96%);
        }
        .aula-html-tipografia .box.exemplo .excontent {
          position: relative;
          z-index: 1;
        }
        .aula-html-tipografia .frasechave {
          background: linear-gradient(160deg, rgba(226, 62, 87, 0.17), rgba(226, 62, 87, 0.05));
          border: 1px solid rgba(226, 62, 87, 0.45);
          border-radius: 14px;
          padding: 14px 16px;
          margin: 16px 0;
        }
        .aula-html-tipografia .frasechave .flabel {
          color: ${tema.destaque};
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 1.8px;
          margin: 0 0 6px;
          display: flex;
          align-items: center;
        }
        .aula-html-tipografia .frasechave p.fq2 {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 19px;
          line-height: 1.45;
          margin: 0;
          color: #fdf3f4;
        }
        .aula-html-tipografia .fimbloco {
          background: #2e1219;
          border: 1px solid rgba(212, 175, 55, 0.3);
          border-radius: 14px;
          padding: 14px 16px;
          margin: 16px 0 4px;
        }
        .aula-html-tipografia .fimbloco .flabel {
          color: #e9cd6d;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 1.8px;
          margin: 0 0 8px;
          display: flex;
          align-items: center;
          text-transform: uppercase;
        }
        .aula-html-tipografia .fimbloco ul {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .aula-html-tipografia .fimbloco li {
          position: relative;
          font-size: 15.5px;
          line-height: 1.5;
          padding: 5px 0 5px 22px;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.08);
          color: #f8edef;
        }
        .aula-html-tipografia .fimbloco li:last-child {
          border-bottom: none;
        }
        .aula-html-tipografia .fimbloco li::before {
          content: "◆";
          position: absolute;
          left: 2px;
          top: 8px;
          font-size: 8px;
          color: #d4af37;
        }
        .aula-html-tipografia .vazada {
          position: relative;
          height: 140px;
          border-radius: 14px;
          overflow: hidden;
          margin: 16px 0;
          border: 1px solid rgba(212, 175, 55, 0.2);
          background: #250d14;
        }
        .aula-html-tipografia .vazada img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 40%;
          opacity: 0.45;
          display: block;
        }
        .aula-html-tipografia .vazada::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(180deg, rgba(29, 8, 16, 0.72), rgba(29, 8, 16, 0) 38%, rgba(29, 8, 16, 0) 62%, rgba(29, 8, 16, 0.72));
        }
        .aula-html-tipografia ul.tight {
          list-style: none;
          margin: 4px 0 14px;
          padding: 0;
        }
        .aula-html-tipografia ul.tight li {
          position: relative;
          font-size: 16.5px;
          line-height: 1.55;
          padding: 7px 0 7px 24px;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.07);
          color: #f8edef;
        }
        .aula-html-tipografia ul.tight li:last-child {
          border-bottom: none;
        }
        .aula-html-tipografia ul.tight li::before {
          content: "◆";
          position: absolute;
          left: 2px;
          top: 10px;
          font-size: 8px;
          color: #d4af37;
        }
        .aula-html-tipografia mark.karaoke-grifo,
        h1 mark.karaoke-grifo {
          background-color: rgba(253, 224, 71, 0.12) !important;
          color: #ffffff !important;
          font-weight: 600 !important;
          padding: 2px 4px !important;
          border-radius: 4px !important;
          box-decoration-break: slice !important;
          -webkit-box-decoration-break: slice !important;
          outline: 1px solid rgba(250, 204, 21, 0.3) !important;
          outline-offset: 1px !important;
          box-shadow: none !important;
          transition: background-color 0.25s ease-out, outline-color 0.25s ease-out !important;
        }

        /* Karaokê Padrão Oficial do HTML com Mesma Tipografia e Efeito de Destaque */
        .karaoke {
          font-size: 17.5px;
          line-height: 1.85;
          color: #d8bfc4;
          font-family: "Source Sans 3", system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        .karaoke .sent {
          border-radius: 6px;
          padding: 2px 4px;
          cursor: pointer;
          color: #d8bfc4;
          transition: background-color 0.25s ease, color 0.25s ease;
        }
        .karaoke .sent.on {
          background-color: rgba(212, 175, 55, 0.28);
          color: #ffffff;
          font-weight: 600;
        }
        .karaoke .sent.done {
          color: #f8edef;
        }

        /* ══════════════════════════════════════════════════════════════════
           COMPONENTES VISUAIS DE ALTA RETENÇÃO (LABORATÓRIO & DIAGRAMAÇÃO)
           ══════════════════════════════════════════════════════════════════ */

        /* 1. FLUXOGRAMA DE DECISÃO COM SETAS */
        .aula-html-tipografia .fluxo-container {
          margin: 20px 0;
          padding: 16px;
          background: linear-gradient(180deg, rgba(28, 12, 18, 0.9) 0%, rgba(14, 6, 9, 0.95) 100%);
          border: 1px solid rgba(226, 62, 87, 0.35);
          border-radius: 18px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
        }
        .aula-html-tipografia .fluxo-header {
          text-align: center;
          margin-bottom: 14px;
        }
        .aula-html-tipografia .fluxo-tag {
          display: inline-block;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 1.5px;
          color: #e9cd6d;
          background: rgba(212, 175, 55, 0.12);
          border: 1px solid rgba(212, 175, 55, 0.3);
          padding: 3px 10px;
          border-radius: 99px;
          margin-bottom: 6px;
        }
        .aula-html-tipografia .fluxo-titulo {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia .fluxo-pergunta {
          display: flex;
          align-items: center;
          gap: 12px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px dashed rgba(255, 255, 255, 0.15);
          border-radius: 12px;
          padding: 12px 14px;
          margin: 12px 0 16px;
        }
        .aula-html-tipografia .fluxo-icon-box {
          font-size: 24px;
          flex-shrink: 0;
        }
        .aula-html-tipografia .fluxo-pergunta-label {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.4px;
          color: #e9cd6d;
          margin: 0 0 2px;
          text-transform: uppercase;
        }
        .aula-html-tipografia .fluxo-pergunta-txt {
          font-size: 14.5px;
          font-weight: 600;
          color: #ffffff;
          margin: 0;
          line-height: 1.35;
        }
        .aula-html-tipografia .fluxo-setas-split {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 6px;
          text-align: center;
        }
        .aula-html-tipografia .seta-lado {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
        }
        .aula-html-tipografia .seta-label {
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 1px;
          padding: 3px 8px;
          border-radius: 6px;
        }
        .aula-html-tipografia .seta-label.sim {
          color: #f87171;
          background: rgba(239, 68, 68, 0.15);
          border: 1px solid rgba(239, 68, 68, 0.35);
        }
        .aula-html-tipografia .seta-label.nao {
          color: #34d399;
          background: rgba(16, 185, 129, 0.15);
          border: 1px solid rgba(16, 185, 129, 0.35);
        }
        .aula-html-tipografia .seta-glyph {
          font-size: 18px;
          font-weight: 700;
          color: #e9cd6d;
          animation: bounceSeta 1.8s infinite ease-in-out;
        }
        @keyframes bounceSeta {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(4px); }
        }
        .aula-html-tipografia .fluxo-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
        }
        @media (min-width: 640px) {
          .aula-html-tipografia .fluxo-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
        .aula-html-tipografia .fluxo-card {
          padding: 14px;
          border-radius: 14px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .aula-html-tipografia .fluxo-card.crime {
          border: 1px solid rgba(239, 68, 68, 0.45);
          background: linear-gradient(180deg, rgba(239, 68, 68, 0.14) 0%, rgba(20, 6, 10, 0.85) 100%);
        }
        .aula-html-tipografia .fluxo-card.atipico {
          border: 1px solid rgba(16, 185, 129, 0.45);
          background: linear-gradient(180deg, rgba(16, 185, 129, 0.14) 0%, rgba(6, 20, 14, 0.85) 100%);
        }
        .aula-html-tipografia .fluxo-card-badge {
          display: inline-block;
          align-self: flex-start;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.8px;
          padding: 2px 8px;
          border-radius: 99px;
        }
        .aula-html-tipografia .fluxo-card-badge.red {
          color: #fca5a5;
          background: rgba(239, 68, 68, 0.25);
          border: 1px solid rgba(239, 68, 68, 0.4);
        }
        .aula-html-tipografia .fluxo-card-badge.green {
          color: #6ee7b7;
          background: rgba(16, 185, 129, 0.25);
          border: 1px solid rgba(16, 185, 129, 0.4);
        }
        .aula-html-tipografia .fluxo-card-title {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 16.5px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia .fluxo-card-desc {
          font-size: 13.5px;
          color: #e4d5d8;
          line-height: 1.45;
          margin: 0;
          flex-grow: 1;
        }
        .aula-html-tipografia .fluxo-card-footer {
          margin-top: 4px;
          padding-top: 8px;
          border-top: 1px dashed rgba(255, 255, 255, 0.1);
          font-size: 12.5px;
        }
        .aula-html-tipografia .fluxo-card-footer.red {
          color: #fca5a5;
        }
        .aula-html-tipografia .fluxo-card-footer.green {
          color: #6ee7b7;
        }

        /* 2. CARD PENSE ASSIM (ANALOGIA) */
        .aula-html-tipografia .card-insight {
          margin: 18px 0;
          padding: 16px;
          background: linear-gradient(135deg, rgba(38, 22, 12, 0.85) 0%, rgba(20, 10, 15, 0.95) 100%);
          border: 1px solid rgba(234, 179, 8, 0.35);
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
        }
        .aula-html-tipografia .card-insight-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 10px;
        }
        .aula-html-tipografia .card-insight-icon {
          font-size: 24px;
          flex-shrink: 0;
        }
        .aula-html-tipografia .card-insight-tag {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 1.5px;
          color: #fde047;
          display: block;
        }
        .aula-html-tipografia .card-insight-title {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 16.5px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia .card-insight-text {
          font-size: 14.5px;
          line-height: 1.6;
          color: #f5e8ea;
          margin: 0;
        }
        .aula-html-tipografia .card-insight-destaque {
          display: block;
          margin-top: 8px;
          padding: 8px 12px;
          background: rgba(234, 179, 8, 0.12);
          border-left: 3px solid #eab308;
          border-radius: 6px;
          font-weight: 600;
          color: #fef08a;
          font-size: 13.5px;
        }

        /* 3. TABELA SINÓPTICA COMPARATIVA */
        .aula-html-tipografia .tabela-sinoptica-wrap {
          margin: 22px 0;
          background: rgba(22, 9, 14, 0.8);
          border: 1px solid rgba(212, 175, 55, 0.3);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
        }
        .aula-html-tipografia .tabela-header {
          padding: 12px 16px;
          background: rgba(226, 62, 87, 0.18);
          border-bottom: 1px solid rgba(212, 175, 55, 0.25);
        }
        .aula-html-tipografia .tabela-tag {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.6px;
          color: #e9cd6d;
          display: block;
          margin-bottom: 2px;
        }
        .aula-html-tipografia .tabela-title {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 16px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia table.tabela-sinoptica {
          width: 100%;
          border-collapse: collapse;
          font-size: 13.5px;
        }
        .aula-html-tipografia table.tabela-sinoptica th {
          background: rgba(0, 0, 0, 0.3);
          color: #e9cd6d;
          font-weight: 700;
          font-size: 11px;
          letter-spacing: 1px;
          text-transform: uppercase;
          padding: 10px 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          text-align: left;
        }
        .aula-html-tipografia table.tabela-sinoptica td {
          padding: 11px 12px;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.08);
          color: #f8edef;
          line-height: 1.45;
          vertical-align: middle;
        }
        .aula-html-tipografia table.tabela-sinoptica tr:last-child td {
          border-bottom: none;
        }
        .aula-html-tipografia .sub-txt {
          font-size: 11.5px;
          color: #b59ba0;
        }
        .aula-html-tipografia .badge-art {
          display: inline-block;
          font-size: 11.5px;
          font-weight: 700;
          color: #ffffff;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.18);
          padding: 2px 7px;
          border-radius: 6px;
          white-space: nowrap;
        }
        .aula-html-tipografia .badge-pena {
          display: inline-block;
          font-size: 11.5px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 6px;
          white-space: nowrap;
        }
        .aula-html-tipografia .badge-pena.red {
          color: #fca5a5;
          background: rgba(239, 68, 68, 0.18);
          border: 1px solid rgba(239, 68, 68, 0.35);
        }
        .aula-html-tipografia .badge-pena.orange {
          color: #fed7aa;
          background: rgba(249, 115, 22, 0.18);
          border: 1px solid rgba(249, 115, 22, 0.35);
        }
        .aula-html-tipografia .badge-pena.green {
          color: #a7f3d0;
          background: rgba(16, 185, 129, 0.18);
          border: 1px solid rgba(16, 185, 129, 0.35);
        }
        .aula-html-tipografia .badge-pena.blue {
          color: #bae6fd;
          background: rgba(14, 165, 233, 0.18);
          border: 1px solid rgba(14, 165, 233, 0.35);
        }

        /* 4. GRID DO TRIPÉ (3 PILARES DOURADOS) */
        .aula-html-tipografia .bloco-tripe-section {
          margin: 24px 0;
        }
        .aula-html-tipografia .tripe-header {
          text-align: center;
          margin-bottom: 14px;
        }
        .aula-html-tipografia .tripe-tag {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 1.5px;
          color: #e9cd6d;
          background: rgba(212, 175, 55, 0.12);
          border: 1px solid rgba(212, 175, 55, 0.3);
          padding: 3px 10px;
          border-radius: 99px;
          display: inline-block;
          margin-bottom: 6px;
        }
        .aula-html-tipografia .tripe-title {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 20px;
          font-weight: 700;
          color: #ffffff;
          margin: 0 0 4px;
        }
        .aula-html-tipografia .tripe-sub {
          font-size: 13.5px;
          color: #c9a7ad;
          margin: 0;
        }
        .aula-html-tipografia .grid-tripe {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
          margin-top: 12px;
        }
        @media (min-width: 640px) {
          .aula-html-tipografia .grid-tripe {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        .aula-html-tipografia .card-tripe {
          position: relative;
          background: linear-gradient(180deg, rgba(38, 16, 23, 0.85) 0%, rgba(18, 7, 11, 0.95) 100%);
          border: 1px solid rgba(212, 175, 55, 0.35);
          border-radius: 16px;
          padding: 18px 14px 14px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
        }
        .aula-html-tipografia .tripe-num {
          position: absolute;
          top: -10px;
          left: 14px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #d4af37;
          color: #1a080d;
          font-weight: 800;
          font-size: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
        }
        .aula-html-tipografia .tripe-icon {
          font-size: 26px;
          margin-bottom: 2px;
        }
        .aula-html-tipografia .tripe-card-title {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 16px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia .tripe-card-desc {
          font-size: 13px;
          color: #d8c0c4;
          line-height: 1.5;
          margin: 0;
        }

        /* 5. CARD CASO REAL (JULGADO) */
        .aula-html-tipografia .card-caso-real {
          margin: 22px 0;
          background: linear-gradient(180deg, rgba(30, 14, 20, 0.85) 0%, rgba(16, 7, 11, 0.95) 100%);
          border: 1px solid rgba(226, 62, 87, 0.35);
          border-radius: 16px;
          padding: 16px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
        }
        .aula-html-tipografia .caso-header {
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          padding-bottom: 10px;
          margin-bottom: 12px;
        }
        .aula-html-tipografia .caso-badge-wrapper {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-bottom: 4px;
        }
        .aula-html-tipografia .caso-badge {
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 1px;
          color: #e9cd6d;
          background: rgba(212, 175, 55, 0.12);
          border: 1px solid rgba(212, 175, 55, 0.3);
          padding: 2px 8px;
          border-radius: 99px;
        }
        .aula-html-tipografia .caso-data {
          font-size: 11px;
          color: #c9a7ad;
        }
        .aula-html-tipografia .caso-origem {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 15.5px;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .aula-html-tipografia .caso-body p {
          font-size: 14px;
          line-height: 1.55;
          color: #e8d9dc;
          margin: 0 0 10px;
        }
        .aula-html-tipografia .caso-tese-box {
          background: rgba(0, 0, 0, 0.4);
          border-left: 3px solid #e9cd6d;
          border-radius: 8px;
          padding: 10px 12px;
          margin-top: 10px;
        }
        .aula-html-tipografia .tese-label {
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 1px;
          color: #e9cd6d;
          display: block;
          margin-bottom: 4px;
        }
        .aula-html-tipografia .tese-text {
          font-size: 13.5px;
          color: #ffffff;
          line-height: 1.5;
          margin: 0;
        }

        /* 6. FECHAMENTO VISUAL */
        .aula-html-tipografia .fimbloco-visual {
          margin: 22px 0;
          background: #240d14;
          border: 1px solid rgba(212, 175, 55, 0.3);
          border-radius: 16px;
          padding: 16px;
        }
        .aula-html-tipografia .fimbloco-head {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }
        .aula-html-tipografia .fimbloco-icon {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #e9cd6d;
          color: #1a080d;
          font-weight: 800;
          font-size: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .aula-html-tipografia .fimbloco-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.8px;
          color: #e9cd6d;
        }
        .aula-html-tipografia .fimbloco-cards {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .aula-html-tipografia .fimbloco-item {
          display: flex;
          gap: 10px;
          align-items: flex-start;
          background: rgba(0, 0, 0, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 10px;
          padding: 10px 12px;
          font-size: 13.5px;
          line-height: 1.45;
          color: #f8edef;
        }
        .aula-html-tipografia .fim-num {
          font-family: "Playfair Display", Georgia, serif;
          font-weight: 700;
          font-size: 13px;
          color: #e9cd6d;
          flex-shrink: 0;
        }

        /* Animação Cinematográfica de Flip 3D para Flashcards */
        .flip-perspective {
          perspective: 1200px;
        }
        .flip-card-inner {
          position: relative;
          width: 100%;
          transform-style: preserve-3d;
          transition: transform 0.65s cubic-bezier(0.34, 1.45, 0.64, 1);
        }
        .flip-card-inner.is-flipped {
          transform: rotateY(180deg);
        }
        .flip-face {
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .flip-face-back {
          transform: rotateY(180deg);
        }
      `}</style>

      {/* Elemento de áudio oculto com captura imediata de metadados e duração real */}
      <audio
        ref={audioRef}
        src={currentAudioSrc || undefined}
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleAudioEnded}
        onError={handleAudioError}
        preload="auto"
      />

      {/* HEADER SUPERIOR NATIVO DINÂMICO (COMPACTO EM QUESTÕES/FLASHCARDS PARA MÁXIMO ESPAÇO) */}
      <header 
        className={`flex items-center justify-between px-3 sm:px-6 border-b shrink-0 z-30 backdrop-blur-md shadow-lg shadow-black/60 transition-all ${
          isQuestao || isFlashcard ? 'py-2 sm:py-2.5' : 'py-3 sm:py-3.5'
        }`}
        style={{
          background: tema.headerBg,
          borderColor: tema.headerBorder,
          paddingTop: isQuestao || isFlashcard 
            ? 'calc(0.75rem + var(--sai-top, env(safe-area-inset-top, 0px)))' 
            : 'calc(1.15rem + var(--sai-top, env(safe-area-inset-top, 0px)))',
          paddingBottom: isQuestao || isFlashcard ? '0.55rem' : '0.85rem'
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onVoltar}
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center shrink-0 transition active:scale-90 shadow-md shadow-black/40 bg-white/10 hover:bg-white/20 text-white touch-manipulation cursor-pointer"
            style={{ borderColor: tema.headerBorder }}
            aria-label="Voltar"
          >
            <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.4} />
          </button>

          <div className="min-w-0 flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <span 
                className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest truncate"
                style={{ color: tema.destaque }}
              >
                {disciplinaNome} · {aula.numeroAula}
              </span>
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  setDrawerAberto(true);
                }}
                className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-bold border border-amber-500/30 shrink-0 hover:bg-amber-500/25 transition active:scale-95 cursor-pointer"
                title="Abrir sumário de etapas"
              >
                {idx + 1} de {total}
              </button>
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate font-serif leading-tight">
              {aula.titulo}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Botão de Chavinha (Switch Toggle) do Grifo da Narração */}
          <button
            type="button"
            onClick={handleToggleGrifoClick}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all active:scale-95 shadow-sm cursor-pointer ${
              grifoAtivo 
                ? 'bg-amber-400/10 border-amber-400/30 text-amber-300' 
                : 'bg-white/5 border-white/10 text-zinc-500'
            }`}
            title={grifoAtivo ? 'Grifo da narração ligado (toque para opções)' : 'Grifo da narração desligado (toque para ligar)'}
            aria-label="Alternar grifo da narração"
          >
            <Highlighter className={`w-3.5 h-3.5 transition-colors ${grifoAtivo ? 'text-amber-400' : 'text-zinc-500'}`} />
            <span className="text-[10px] sm:text-[11px] font-bold hidden xs:inline">
              Grifo
            </span>
            {/* Chavinha Switch Visual */}
            <div 
              className={`w-7 h-4 sm:w-8 sm:h-4.5 rounded-full transition-colors relative flex items-center px-0.5 ${
                grifoAtivo ? 'bg-amber-400' : 'bg-zinc-700'
              }`}
            >
              <div 
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full shadow-sm transform transition-transform duration-200 ${
                  grifoAtivo ? 'translate-x-3 sm:translate-x-3.5 bg-black' : 'translate-x-0 bg-zinc-300'
                }`}
              />
            </div>
          </button>

          {isUltimaEtapa && (
            <button
              type="button"
              onClick={() => onConcluir(total)}
              className="px-3.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white font-black text-[11px] transition flex items-center gap-1.5 active:scale-95 shadow-md shrink-0"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span className="hidden xs:inline">Concluir</span>
            </button>
          )}
        </div>
      </header>

      {/* BARRA DE PROGRESSO SEGMENTADA / DINÂMICA NO TOPO */}
      <div className="w-full px-3 sm:px-6 py-1.5 bg-[#09090B]/90 border-b border-white/[0.05] shrink-0">
        {total <= 16 ? (
          <div className="max-w-5xl mx-auto flex items-center gap-1.5">
            {slides.map((_, sIdx) => {
              const done = sIdx < idx;
              const current = sIdx === idx;
              return (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setNavDir(sIdx >= idx ? 1 : -1);
                    setIdx(sIdx);
                  }}
                  aria-label={`Ir para etapa ${sIdx + 1}`}
                  className="h-1.5 flex-1 rounded-full overflow-hidden bg-white/10 transition-all cursor-pointer hover:bg-white/20"
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: done || current ? '100%' : '0%',
                      background: done || current ? tema.accentGradient : 'transparent',
                      opacity: done ? 0.65 : 1,
                    }}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="max-w-5xl mx-auto h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${((idx + 1) / total) * 100}%`,
                background: tema.accentGradient,
              }}
            />
          </div>
        )}
      </div>

      {/* CORPO PRINCIPAL: SIDEBAR DE ETAPAS NO DESKTOP + PALCO CENTRAL FLUIDO */}
      <div className="flex-1 min-h-0 flex w-full max-w-6xl mx-auto">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0B0B0E] py-4 px-3 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
          <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            Etapas da aula ({idx + 1}/{total})
          </p>
          <div className="space-y-1">
            {slides.map((s, sIdx) => {
              const isAtual = sIdx === idx;
              const isPassada = sIdx < idx;
              const label = s.titulo || s.tipo || `Etapa ${sIdx + 1}`;
              return (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setNavDir(sIdx >= idx ? 1 : -1);
                    setIdx(sIdx);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                    isAtual
                      ? 'bg-white/[0.08] text-white font-semibold'
                      : isPassada
                      ? 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                      : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 border ${
                      isAtual
                        ? 'border-white/25 text-white'
                        : isPassada
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-white/[0.03] border-white/[0.06] text-zinc-500'
                    }`}
                    style={isAtual ? { background: tema.accentGradient } : undefined}
                  >
                    {isPassada ? <Check className="w-3 h-3" /> : sIdx + 1}
                  </span>
                  <span className="truncate flex-1">{label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* ÁREA CENTRAL DE CONTEÚDO COM TRANSIÇÃO DIRECIONAL FLUIDA */}
        <main ref={mainRef} className="flex-1 w-full overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 pb-56 sm:pb-64 lg:pb-32 max-w-3xl mx-auto scroll-smooth">
          {slideAtual && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idx}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: navDir * 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: navDir * -20 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="space-y-4 sm:space-y-5"
              >
            {/* Tag / Kicker da Etapa limpo e elegante (Sem redundâncias de tags na direita) */}
            <div className="flex items-center justify-between gap-2">
              <span 
                className="text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: tema.destaque }}
              >
                <span className="text-[9px] text-[#d4af37]">◆</span>
                {kickerFormatado}
              </span>
              {/* Tag contextual apenas em tipos específicos (sem poluir Questões/Flashcards/Conteúdo) */}
              {!isQuestao && !isFlashcard && slideAtual.tipo !== 'Conteúdo' && (
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10">
                  {slideAtual.tipo}
                </span>
              )}
            </div>

            {/* Imagem Cinematográfica com Altura Otimizada e Efeito de Zoom Suave "pra dentro" (Oculta em Questões/Flashcards para máximo espaço) */}
            {imagemUrl && !isQuestao && !isFlashcard && !isInterativo && !imgErrors[idx] && (
              <div className="relative w-full aspect-[16/8] sm:aspect-[16/7.5] max-h-[190px] sm:max-h-[230px] rounded-2xl sm:rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#250d14] group">
                <img
                  key={`${idx}-${imagemUrl}`}
                  src={imagemUrl}
                  alt={slideAtual.alt || slideAtual.titulo || aula.titulo}
                  className="w-full h-full object-cover object-center img-zoom-in group-hover:scale-105 transition-transform duration-700"
                  loading="eager"
                  fetchPriority="high"
                  onError={(e) => {
                    if (idx === 0 && aula.capaUrl && e.currentTarget.src !== aula.capaUrl) {
                      e.currentTarget.src = aula.capaUrl;
                    } else {
                      // Nos demais slides (idx > 0), se a imagem da etapa falhar (404),
                      // NUNCA repetir a capa! Oculta o container para manter a leitura limpa e sem duplicatas.
                      setImgErrors((prev) => ({ ...prev, [idx]: true }));
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
              </div>
            )}

            {/* Título do Slide: Oculta se for apenas 'Questão 1' ou 'Flashcard 1' para despoluir a tela */}
            {slideAtual.titulo && !isTituloRedundante && (
              <>
                <h1 
                  className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {isTituloAtivo ? (
                    <mark className="karaoke-grifo">{slideAtual.titulo}</mark>
                  ) : (
                    slideAtual.titulo
                  )}
                </h1>
                <div 
                  className="h-[3px] w-20 rounded-full shadow-sm"
                  style={{ background: `linear-gradient(90deg, ${tema.destaque}, #d4af37)` }}
                />
              </>
            )}

            {/* Bloco de Questão Prática com Seleção -> Botão Responder -> Comentário com feedback */}
            {isQuestao && (
              <div className="rounded-3xl border border-white/15 p-5 sm:p-6 bg-gradient-to-b from-[#2e1219]/90 to-[#1d0810]/95 shadow-2xl space-y-4 animate-in fade-in zoom-in-[0.98] duration-300">
                {/* Header da questão com foco no aprendizado prático (Sem repetir 'Questão') */}
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <span 
                    className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full bg-white/5 border border-white/10 flex items-center gap-1.5"
                    style={{ color: tema.destaque }}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Treinamento Prático</span>
                  </span>
                  <span className="text-[11px] font-bold text-zinc-400">
                    {respostaConfirmada ? 'Gabarito e Comentário' : 'Selecione e confirme'}
                  </span>
                </div>

                {slideAtual.intro && (
                  <p 
                    className="text-xs sm:text-sm text-zinc-300 italic leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: slideAtual.intro }}
                  />
                )}

                {slideAtual.questao && (
                  <h3 className="text-base sm:text-lg font-bold text-white leading-relaxed font-serif">
                    {slideAtual.questao}
                  </h3>
                )}

                {slideAtual.opcoes && (
                  <div className="space-y-2.5 pt-1">
                    {slideAtual.opcoes.map((opcao, oi) => {
                      const letras = ['A', 'B', 'C', 'D', 'E'];
                      const isSelected = respostaSelecionada === oi;
                      const corretaIdx = slideAtual.correta ?? slideAtual.certa ?? 0;
                      const isCorreta = oi === corretaIdx;

                      let btnStyle = 'border-white/15 bg-white/5 hover:bg-white/10 text-zinc-200';
                      
                      if (!respostaConfirmada) {
                        if (isSelected) {
                          btnStyle = 'border-amber-400 bg-amber-400/15 text-white font-bold ring-1 ring-amber-400/40 shadow-md scale-[1.01]';
                        }
                      } else {
                        if (isCorreta) {
                          btnStyle = 'border-emerald-500 bg-emerald-500/25 text-emerald-200 font-bold ring-1 ring-emerald-500/50 shadow-md';
                        } else if (isSelected && !isCorreta) {
                          btnStyle = 'border-red-500 bg-red-500/25 text-red-200 font-bold ring-1 ring-red-500/50 shadow-md';
                        } else {
                          btnStyle = 'border-white/5 bg-white/[0.02] text-zinc-500 opacity-40';
                        }
                      }

                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={respostaConfirmada}
                          onClick={() => {
                            haptic.selection();
                            setRespostaSelecionada(oi);
                          }}
                          className={`w-full p-3.5 sm:p-4 rounded-2xl border text-left flex items-start gap-3 transition-all active:scale-[0.99] cursor-pointer ${btnStyle}`}
                        >
                          <span 
                            className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition-colors ${
                              respostaConfirmada && isCorreta
                                ? 'bg-emerald-500 text-white'
                                : respostaConfirmada && isSelected && !isCorreta
                                ? 'bg-red-500 text-white'
                                : isSelected
                                ? 'bg-amber-400 text-black font-black'
                                : 'bg-white/10 text-zinc-300'
                            }`}
                          >
                            {letras[oi]}
                          </span>
                          <span className="text-xs sm:text-sm leading-relaxed pt-0.5">{opcao}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Botão Responder: surge assim que o aluno escolhe uma alternativa */}
                {slideAtual.opcoes && respostaSelecionada !== null && !respostaConfirmada && (
                  <div className="pt-2 animate-in fade-in duration-200">
                    <button
                      type="button"
                      onClick={() => {
                        const corretaIdx = slideAtual.correta ?? slideAtual.certa ?? 0;
                        if (respostaSelecionada === corretaIdx) {
                          haptic.success();
                        } else {
                          haptic.error();
                        }
                        setRespostaConfirmada(true);
                      }}
                      className="w-full py-3.5 sm:py-4 px-4 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-xl flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer"
                      style={{ background: tema.accentGradient }}
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>Responder</span>
                    </button>
                  </div>
                )}

                {/* Card de Comentário / Justificativa que sobe após responder */}
                {respostaConfirmada && (
                  <div 
                    className="rounded-2xl border p-4 sm:p-5 mt-3 space-y-2.5 animate-in slide-in-from-bottom-3 fade-in duration-300 shadow-xl"
                    style={{
                      backgroundColor: respostaSelecionada === (slideAtual.correta ?? slideAtual.certa ?? 0)
                        ? 'rgba(6, 78, 59, 0.4)'
                        : 'rgba(127, 29, 29, 0.4)',
                      borderColor: respostaSelecionada === (slideAtual.correta ?? slideAtual.certa ?? 0)
                        ? 'rgba(52, 211, 153, 0.45)'
                        : 'rgba(248, 113, 113, 0.45)'
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {respostaSelecionada === (slideAtual.correta ?? slideAtual.certa ?? 0) ? (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 stroke-[2.5]" />
                          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
                            Excelente! Resposta Correta!
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-5 h-5 text-red-400 stroke-[2.5]" />
                          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-red-300">
                            Resposta Incorreta! Veja a explicação:
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs sm:text-sm leading-relaxed text-zinc-200 pt-2 border-t border-white/10">
                      <p className="font-bold text-white mb-1">
                        Comentário do Professor / Gabarito Comentado:
                      </p>
                      <p>
                        {slideAtual.feedback || slideAtual.explicacao || slideAtual.comentario || (
                          `A alternativa correta é a letra ${['A', 'B', 'C', 'D', 'E'][slideAtual.correta ?? slideAtual.certa ?? 0]}.`
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bloco de Flashcard Interativo com Efeito 3D Flip Card */}
            {isFlashcard && (
              <div className="w-full flip-perspective my-2 select-none">
                <div 
                  onClick={() => {
                    haptic.medium();
                    setFlashcardVirado(!flashcardVirado);
                  }}
                  className={`flip-card-inner min-h-[300px] sm:min-h-[340px] cursor-pointer ${
                    flashcardVirado ? 'is-flipped' : ''
                  }`}
                >
                  {/* FACE 1: FRENTE DO FLASHCARD */}
                  <div className="flip-face absolute inset-0 w-full h-full rounded-3xl border border-amber-500/40 bg-gradient-to-b from-amber-950/40 via-[#180a10]/95 to-[#120409] p-6 sm:p-8 flex flex-col justify-between shadow-2xl shadow-amber-950/30 hover:border-amber-400/70 transition-colors">
                    <div className="flex items-center justify-between gap-2 border-b border-amber-500/20 pb-3">
                      <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-amber-400 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30">
                        FRENTE · CONCEITO
                      </span>
                      
                    </div>

                    <div className="my-auto py-6 flex items-center justify-center text-center">
                      <div 
                        className="text-lg sm:text-2xl font-serif font-bold text-white leading-relaxed max-w-xl mx-auto [&_b]:text-[#e9cd6d] [&_strong]:text-[#e9cd6d]"
                        dangerouslySetInnerHTML={{ __html: slideAtual.frente || '' }}
                      />
                    </div>

                    <div className="border-t border-white/10 pt-3 text-center">
                      <p className="text-[11px] sm:text-xs text-amber-300/85 font-medium flex items-center justify-center gap-1.5">
                        <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                        <span>Toque para virar</span>
                      </p>
                    </div>
                  </div>

                  {/* FACE 2: VERSO DO FLASHCARD (FLIP DE 180 GRAUS) */}
                  <div className="flip-face flip-face-back absolute inset-0 w-full h-full rounded-3xl border border-emerald-500/45 bg-gradient-to-b from-[#0b2918]/60 via-[#140810]/95 to-[#120409] p-6 sm:p-8 flex flex-col justify-between shadow-2xl shadow-emerald-950/40 hover:border-emerald-400/70 transition-colors">
                    <div className="flex items-center justify-between gap-2 border-b border-emerald-500/20 pb-3">
                      <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30">
                        VERSO · RESPOSTA
                      </span>
                      
                    </div>

                    <div className="my-auto py-6 flex items-center justify-center text-center overflow-y-auto max-h-[220px]">
                      <div 
                        className="text-base sm:text-xl font-serif text-white leading-relaxed max-w-xl mx-auto space-y-3 [&_b]:text-[#e9cd6d] [&_strong]:text-[#e9cd6d] [&_p]:mb-2"
                        dangerouslySetInnerHTML={{ __html: slideAtual.verso || '' }}
                      />
                    </div>

                    <div className="border-t border-white/10 pt-3 text-center">
                      <p className="text-[11px] sm:text-xs text-emerald-300/80 font-medium flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Resposta</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bloco de Karaokê: 100% Padrão HTML Original com Frases Interativas e Destaque Sincronizado */}
            {(slideAtual.tipo === 'Karaokê' || (!slideAtual.corpo && slideAtual.frases && slideAtual.frases.length > 0)) && (
              <div className="my-2 space-y-3">
                <div className="karaoke text-[17px] sm:text-[18.5px] leading-[1.85] text-[#d8bfc4] select-none font-sans">
                  {(slideAtual.frases || frasesNarr).map((frase, fi) => {
                    const isAtiva = tocando && karaIdx === fi;
                    const isDone = tocando && karaIdx > fi;
                    return (
                      <span
                        key={fi}
                        onClick={() => {
                          haptic.selection();
                          if (window.speechSynthesis) {
                            window.speechSynthesis.cancel();
                          }
                          limparKaraokeTtsTimer();
                          if (audioRef.current && duracao > 0 && faixasKaraoke[fi] && !usandoTts) {
                            audioRef.current.currentTime = faixasKaraoke[fi].start * duracao;
                            if (!tocando) {
                              audioRef.current.playbackRate = velocidade;
                              audioRef.current.play()
                                .then(() => setTocando(true))
                                .catch((err) => {
                                  console.warn('Erro ao tocar áudio no clique do karaokê:', err);
                                  handleAudioError(err);
                                });
                            }
                          }
                        }}
                        className={`sent inline rounded-md px-1.5 py-0.5 mx-0.5 cursor-pointer transition-all duration-200 ${
                          isAtiva ? 'on' : isDone ? 'done' : ''
                        }`}
                      >
                        {frase}{' '}
                      </span>
                    );
                  })}
                </div>

                <p className="text-xs sm:text-[13px] text-[#c9b083]/80 italic flex items-center gap-1.5 pt-2 border-t border-white/10">
                  <Volume2 className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                  <span>Toque em qualquer frase para ouvir a partir dela.</span>
                </p>
              </div>
            )}

            {/* Bloco de Completar a Frase (Lacunas Interativas) */}
            {slideAtual.tipo === 'Completar' && (
              <EtapaCompletar slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Verdadeiro ou Falso (Arraste e Decida) */}
            {slideAtual.tipo === 'Verdadeiro ou falso' && (
              <EtapaVerdadeiroFalso slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Ligar Termos Interativo (2 Colunas com Validação) */}
            {(slideAtual.tipo === 'Ligar termos' || (slideAtual.pares && slideAtual.pares.length > 0 && !isQuestao && !isFlashcard)) && (
              <EtapaLigarTermos slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Linha do Tempo Cronológica */}
            {slideAtual.tipo === 'Linha do tempo' && (
              <EtapaLinhaDoTempo slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Mapa Mental Interativo */}
            {slideAtual.tipo === 'Mapa mental' && (
              <EtapaMapaMental slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Desafio Quiz */}
            {slideAtual.tipo === 'Desafio' && (
              <EtapaDesafio slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Comparador Visual (Antes/Depois) */}
            {slideAtual.tipo === 'Comparador' && (
              <EtapaComparador slide={slideAtual} tema={tema} />
            )}

            {/* Bloco de Toque e Revele (Cartas com Perguntas e Respostas) */}
            {slideAtual.cartas && slideAtual.cartas.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
                  <span className="text-xs font-black uppercase tracking-widest text-[#d4af37] flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4" />
                    <span>Toque, Pense e Revele</span>
                  </span>
                  <span className="text-[11px] font-bold text-zinc-400">
                    Toque em cada carta para virar
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {slideAtual.cartas.map((carta: any, ci: number) => {
                    const revelada = Boolean(cartasReveladas[ci]);
                    return (
                      <div
                        key={ci}
                        onClick={() => {
                          haptic.medium();
                          setCartasReveladas(prev => ({ ...prev, [ci]: !prev[ci] }));
                        }}
                        className={`p-4 sm:p-5 rounded-2xl border min-h-[140px] flex flex-col justify-between transition-all cursor-pointer shadow-lg ${
                          revelada
                            ? 'border-amber-400/50 bg-[#2e1219]'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-400 mb-2">
                          <span>Carta {ci + 1}</span>
                          <span className="text-zinc-400 flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" /> {revelada ? 'Ocultar' : 'Revelar'}
                          </span>
                        </div>
                        {revelada ? (
                          <div 
                            className="text-xs sm:text-sm text-emerald-200 leading-relaxed font-serif my-auto [&_b]:text-[#e9cd6d]"
                            dangerouslySetInnerHTML={{ __html: carta.r }}
                          />
                        ) : (
                          <p className="text-xs sm:text-sm text-white font-bold leading-relaxed my-auto font-serif">
                            {carta.p}
                          </p>
                        )}
                        <span className="text-[10px] text-zinc-500 mt-2">
                          {revelada ? '✓ Resposta correta' : 'Toque para checar a resposta'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bloco de Explorar Hotspots na Imagem */}
            {slideAtual.pontos && slideAtual.pontos.length > 0 && (
              <div className="space-y-4 pt-1">
                <div className="relative w-full rounded-2xl overflow-hidden border border-white/15 shadow-xl bg-black/50 aspect-[16/9]">
                  {imagemUrl && (
                    <img 
                      src={imagemUrl} 
                      alt="Cena interativa" 
                      className="w-full h-full object-cover" 
                    />
                  )}
                  {slideAtual.pontos.map((ponto: any, pi: number) => {
                    const isAtivo = pontoAtivo === pi;
                    return (
                      <button
                        key={pi}
                        type="button"
                        onClick={() => {
                          haptic.selection();
                          setPontoAtivo(pi);
                        }}
                        style={{ left: `${ponto.x}%`, top: `${ponto.y}%` }}
                        className={`absolute w-8 h-8 -ml-4 -mt-4 rounded-full flex items-center justify-center font-black text-xs transition-all shadow-xl ${
                          isAtivo
                            ? 'bg-amber-400 text-black ring-4 ring-amber-400/40 scale-125 z-10'
                            : 'bg-black/80 text-amber-400 border border-amber-400/60 hover:scale-110'
                        }`}
                      >
                        {pi + 1}
                      </button>
                    );
                  })}
                </div>

                {slideAtual.pontos[pontoAtivo] && (
                  <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/30 bg-[#250d14] space-y-2 animate-in fade-in duration-200 shadow-xl">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-400 text-black flex items-center justify-center text-[10px] font-black">
                        {pontoAtivo + 1}
                      </span>
                      <h4 className="font-bold text-white text-sm sm:text-base font-serif">
                        {slideAtual.pontos[pontoAtivo].titulo}
                      </h4>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {slideAtual.pontos[pontoAtivo].texto}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Conteúdo Rico da Aula: 100% Tipografia Autêntica do HTML com Grifo Leve por cima (oculto em flashcards/karaokê/questões para zero duplicação) */}
            {!isInterativo && (slideAtual.corpo || htmlComGrifo) && (
              <div 
                className="aula-html-tipografia pt-1"
                dangerouslySetInnerHTML={{ __html: htmlComGrifo }}
              />
            )}

            {/* Fallback de Conteúdo de Texto caso não haja corpo HTML e não seja interativo */}
            {!isInterativo && !slideAtual.corpo && !htmlComGrifo && (slideAtual.texto || slideAtual.narr) && (
              <div className="aula-html-tipografia pt-1 space-y-3">
                <p className="text-base sm:text-lg leading-relaxed text-zinc-200">
                  {slideAtual.texto || slideAtual.narr}
                </p>
              </div>
            )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* RODAPÉ NATIVO COMPLETO, ENCORPADO (ALTO) E 100% RESPONSIVO COM SAFE AREA INSET BOTTOM */}
      <footer 
        className="fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl border-t border-white/10 px-3.5 sm:px-6 py-3.5 sm:py-4 shadow-2xl"
        style={{
          backgroundColor: tema.footerBg,
          paddingBottom: 'calc(1.75rem + var(--sai-bottom, env(safe-area-inset-bottom, 24px)))'
        }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Botão Anterior: Alto e Ergonômico */}
          <button
            type="button"
            onClick={voltarEtapa}
            disabled={idx === 0}
            className={`min-w-[98px] sm:min-w-[124px] h-14 sm:h-[58px] px-3.5 sm:px-4 rounded-2xl border font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition active:scale-95 shrink-0 ${
              idx === 0 
                ? 'opacity-30 border-white/5 bg-white/5 text-zinc-500 cursor-not-allowed'
                : 'border-white/20 bg-white/5 hover:bg-white/10 text-zinc-100 shadow-md'
            }`}
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
            <span>Anterior</span>
          </button>

          {/* Player Central: Apenas Botão Play/Pause e Seletor de Velocidade */}
          <div 
            onClick={toggleAudio}
            className="flex-1 min-w-0 h-14 sm:h-[58px] px-4 sm:px-6 rounded-2xl border border-white/20 bg-white/5 hover:bg-white/10 flex items-center justify-between sm:justify-center sm:gap-8 cursor-pointer transition active:scale-[0.99] shadow-inner"
            title="Tocar ou pausar narração desta etapa"
          >
            <button
              type="button"
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white shrink-0 shadow-lg shadow-black/50 transition active:scale-90 ${
                tocando ? 'ring-2 ring-white/40 animate-pulse' : ''
              }`}
              style={{ background: tema.accentGradient }}
              aria-label={tocando ? 'Pausar narração' : 'Tocar narração'}
            >
              {tocando ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            {/* Seletor de Velocidade da Narração (1x, 1.25x, 1.5x, 2x) */}
            <button
              type="button"
              onClick={alternarVelocidade}
              className="px-3 py-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-amber-300 font-mono text-xs sm:text-sm font-black transition active:scale-90 shadow-sm"
              title="Alterar velocidade de reprodução"
            >
              {velocidade}x
            </button>
          </div>

          {/* Botão Próximo / Concluir: Alto, Destaque e Largura Segura */}
          <button
            type="button"
            onClick={avancarEtapa}
            className={`min-w-[100px] sm:min-w-[126px] h-14 sm:h-[58px] px-3.5 sm:px-4 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition active:scale-95 shadow-xl shrink-0 ${
              isUltimaEtapa
                ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-emerald-950/40'
                : 'text-white shadow-black/40'
            }`}
            style={{
              background: isUltimaEtapa 
                ? '#10b981' 
                : tema.accentGradient
            }}
          >
            <span>{isUltimaEtapa ? 'Concluir' : 'Próximo'}</span>
            {isUltimaEtapa ? (
              <Check className="w-5 h-5 stroke-[3]" />
            ) : (
              <ChevronRight className="w-5 h-5 stroke-[2.5]" />
            )}
          </button>

          
        </div>
      </footer>

      {/* DRAWER DO MINI-SUMÁRIO DE ETAPAS (BOTTOM SHEET FLUIDO E MODERNO) */}
      {drawerAberto && (
        <div 
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setDrawerAberto(false)}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl mx-auto rounded-t-3xl border-t border-x border-white/15 bg-[#18090f]/98 shadow-2xl flex flex-col max-h-[82vh] animate-in slide-in-from-bottom duration-300"
            style={{ backgroundColor: tema.bg }}
          >
            {/* Header do Drawer */}
            <div className="p-4 sm:p-5 border-b border-white/10 shrink-0">
              <div className="w-12 h-1.5 rounded-full bg-white/20 mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                    Navegação Rápida · {disciplinaNome}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white truncate font-serif">
                    {aula.titulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerAberto(false)}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-100 transition active:scale-90 touch-manipulation cursor-pointer shrink-0"
                  aria-label="Fechar sumário"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Progresso visual */}
              <div className="mt-3 flex items-center justify-between text-xs text-zinc-400 mb-1.5 font-bold">
                <span>Progresso da Aula</span>
                <span className="text-amber-300">{Math.round(((idx + 1) / total) * 100)}% ({idx + 1} de {total})</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all duration-300"
                  style={{ 
                    width: `${((idx + 1) / total) * 100}%`,
                    background: tema.accentGradient
                  }}
                />
              </div>
            </div>

            {/* Lista rolável de todos os slides da aula */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
              {slides.map((s, si) => {
                const isAtual = si === idx;
                const isConcluido = si < idx;

                let tipoIcon = <BookOpen className="w-4 h-4 text-zinc-400" />;
                if (s.tipo === 'Questão' || s.tipo === 'Questão de banca' || s.opcoes) {
                  tipoIcon = <HelpCircle className="w-4 h-4 text-amber-400" />;
                } else if (s.tipo === 'Flashcard') {
                  tipoIcon = <RotateCcw className="w-4 h-4 text-emerald-400" />;
                } else if (s.tipo === 'Karaokê' || s.frases) {
                  tipoIcon = <Volume2 className="w-4 h-4 text-rose-400" />;
                } else if (s.tipo === 'Ligar termos') {
                  tipoIcon = <Link2 className="w-4 h-4 text-sky-400" />;
                }

                return (
                  <button
                    key={si}
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      setIdx(si);
                      setDrawerAberto(false);
                    }}
                    className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer ${
                      isAtual
                        ? 'border-amber-400 bg-amber-400/20 text-white font-bold ring-1 ring-amber-400/50 shadow-md scale-[1.01]'
                        : isConcluido
                        ? 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06] text-zinc-300'
                        : 'border-white/5 bg-transparent hover:bg-white/[0.03] text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span 
                        className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-mono font-black shrink-0 ${
                          isAtual
                            ? 'bg-amber-400 text-black'
                            : isConcluido
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/10 text-zinc-400'
                        }`}
                      >
                        {String(si + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-2 truncate">
                        {tipoIcon}
                        <span className="text-xs sm:text-sm font-medium truncate text-white">
                          {s.titulo || s.kicker || `Etapa ${si + 1}`}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
                        {s.tipo}
                      </span>
                      {isConcluido && (
                        <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DO GRIFO DA NARRAÇÃO (2 OPÇÕES: ESTA AULA OU TODAS AS AULAS) */}
      {modalGrifoAberto && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setModalGrifoAberto(false)}
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-white/15 p-5 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200 space-y-4"
            style={{ backgroundColor: tema.bg }}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                <Highlighter className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white font-serif">Grifo da Narração</h3>
                <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">
                  Como deseja desativar o destaque sincronizado com a voz?
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  haptic.light();
                  setGrifoAulaAtivo(false);
                  setModalGrifoAberto(false);
                }}
                className="w-full p-3.5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 text-left transition flex items-center justify-between group active:scale-[0.99] cursor-pointer"
              >
                <div>
                  <div className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-300 transition-colors">
                    Desligar para esta aula
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    O grifo será desativado apenas nesta aula atual
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  haptic.light();
                  setGrifoAulaAtivo(false);
                  setGrifoGlobalAtivo(false);
                  try {
                    localStorage.setItem('aulas_grifo_global_desativado', 'true');
                  } catch {}
                  setModalGrifoAberto(false);
                }}
                className="w-full p-3.5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 text-left transition flex items-center justify-between group active:scale-[0.99] cursor-pointer"
              >
                <div>
                  <div className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-300 transition-colors">
                    Desligar para todas as aulas
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Nenhuma aula exibirá o grifo por padrão
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                haptic.selection();
                setModalGrifoAberto(false);
              }}
              className="w-full py-2.5 text-center text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer"
            >
              Cancelar (manter ligado)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
