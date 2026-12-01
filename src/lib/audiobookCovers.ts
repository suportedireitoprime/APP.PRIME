import bibliotecaCoverImg from '@/assets/biblioteca-cover.webp';
import cover1984 from '@/assets/covers/1984_manual.webp';
import coverAcessoJustica from '@/assets/covers/acesso_a_justica_manual.webp';
import coverArteGuerra from '@/assets/covers/a_arte_da_guerra_manual.webp';
import coverEraDireitos from '@/assets/covers/a_era_dos_direitos_manual.webp';
import coverLutaDireito from '@/assets/covers/a_luta_pelo_direito_manual.webp';
import coverRiquezaNacoes from '@/assets/covers/a_riqueza_das_nacoes.webp';
import coverTeoriaFormas from '@/assets/covers/a_teoria_das_formas_de_governo_manual.webp';
import coverComoDemocracias from '@/assets/covers/como_as_democracias_morrem_manual.webp';
import coverDosDelitos from '@/assets/covers/dos_delitos_e_das_penas_manual.webp';
import coverElesOsJuizes from '@/assets/covers/eles_os_juizes_vistos_por_nos_os_advogados_manual.webp';
import coverEticaNicomaco from '@/assets/covers/etica_a_nicomaco_manual.webp';
import coverFilosofiaDireito from '@/assets/covers/filosofia_do_direito.webp';
import coverIntroducaoDireito from '@/assets/covers/introducao_ao_estudo_do_direito.webp';
import coverJusticaSandel from '@/assets/covers/justica_o_que_e_fazer_a_coisa_certa_manual.webp';
import coverLicoesPreliminares from '@/assets/covers/licoes_preliminares_de_direito.webp';
import coverAdvogadoDiabo from '@/assets/covers/o_advogado_do_diabo.webp';
import coverExploradoresCavernas from '@/assets/covers/o_caso_dos_exploradores_de_cavernas_manual.webp';
import coverContratoSocial from '@/assets/covers/o_contrato_social_manual.webp';
import coverEspiritoLeis from '@/assets/covers/o_espirito_das_leis_manual.webp';
import coverFuturoDemocracia from '@/assets/covers/o_futuro_da_democracia_manual.webp';
import coverLeviata from '@/assets/covers/o_leviata_manual.webp';
import coverMongeExecutivo from '@/assets/covers/o_monge_e_o_executivo_manual.webp';
import coverMundoAssombrado from '@/assets/covers/o_mundo_assombrado_pelos_demonios_manual.webp';
import coverMundoSofia from '@/assets/covers/o_mundo_de_sofia_manual.webp';
import coverPrincipe from '@/assets/covers/o_principe_manual.webp';
import coverProcesso from '@/assets/covers/o_processo_manual.webp';
import coverQueEDireito from '@/assets/covers/o_que_e_direito_primeiros_passos_manual.webp';
import coverUltimoDia from '@/assets/covers/o_ultimo_dia_de_um_condenado_manual.webp';
import coverSobreLiberdade from '@/assets/covers/sobre_a_liberdade_manual.webp';
import coverVigiarPunir from '@/assets/covers/vigiar_e_punir_nascimento_da_prisao_manual.webp';
import coverVirandoMesa from '@/assets/covers/virando_a_propria_mesa_manual.webp';
import coverRepublica from '@/assets/covers/a_republica_manual.webp';
import coverTeoriaPura from '@/assets/covers/teoria_pura_do_direito_manual.webp';
import coverMeta from '@/assets/covers/a_meta_um_processo_de_melhoria_continua_manual.webp';

const LOCAL_COVER_BY_KEY: Record<string, string> = {
  '1984_manual': cover1984,
  'acesso_a_justica_manual': coverAcessoJustica,
  'a_arte_da_guerra_manual': coverArteGuerra,
  'a_era_dos_direitos_manual': coverEraDireitos,
  'a_luta_pelo_direito_manual': coverLutaDireito,
  'a_riqueza_das_nacoes': coverRiquezaNacoes,
  'a_teoria_das_formas_de_governo_manual': coverTeoriaFormas,
  'como_as_democracias_morrem_manual': coverComoDemocracias,
  'dos_delitos_e_das_penas_manual': coverDosDelitos,
  'eles_os_juizes_vistos_por_nos_os_advogados_manual': coverElesOsJuizes,
  'etica_a_nicomaco_manual': coverEticaNicomaco,
  'filosofia_do_direito': coverFilosofiaDireito,
  'introducao_ao_estudo_do_direito': coverIntroducaoDireito,
  'justica_o_que_e_fazer_a_coisa_certa_manual': coverJusticaSandel,
  'licoes_preliminares_de_direito': coverLicoesPreliminares,
  'o_advogado_do_diabo': coverAdvogadoDiabo,
  'o_caso_dos_exploradores_de_cavernas_manual': coverExploradoresCavernas,
  'o_contrato_social_manual': coverContratoSocial,
  'o_espirito_das_leis_manual': coverEspiritoLeis,
  'o_futuro_da_democracia_manual': coverFuturoDemocracia,
  'o_leviata_manual': coverLeviata,
  'o_monge_e_o_executivo_manual': coverMongeExecutivo,
  'o_mundo_assombrado_pelos_demonios_manual': coverMundoAssombrado,
  'o_mundo_de_sofia_manual': coverMundoSofia,
  'o_principe_manual': coverPrincipe,
  'o_processo_manual': coverProcesso,
  'o_que_e_direito_primeiros_passos_manual': coverQueEDireito,
  'o_ultimo_dia_de_um_condenado_manual': coverUltimoDia,
  'sobre_a_liberdade_manual': coverSobreLiberdade,
  'vigiar_e_punir_nascimento_da_prisao_manual': coverVigiarPunir,
  'virando_a_propria_mesa_manual': coverVirandoMesa,
  'a_republica_manual': coverRepublica,
  'teoria_pura_do_direito_manual': coverTeoriaPura,
  'a_meta_um_processo_de_melhoria_continua_manual': coverMeta,
};

/**
 * Resolve capa de audiobook substituindo URLs antigas quebradas (.jpg do bucket legado)
 * pelos assets WebP empacotados localmente, com fallback seguro para bibliotecaCoverImg.
 */
export function resolveAudiobookCover(capaUrl?: string | null): string {
  if (!capaUrl) return bibliotecaCoverImg;
  const filename = capaUrl.split('/').pop()?.replace(/\.(jpg|jpeg|png|webp)(\?.*)?$/i, '') || '';
  if (LOCAL_COVER_BY_KEY[filename]) {
    return LOCAL_COVER_BY_KEY[filename];
  }
  if (capaUrl.includes('/biblioteca-obras/capas/')) {
    return bibliotecaCoverImg;
  }
  return capaUrl;
}

export const AUDIOBOOK_FALLBACK_COVER = bibliotecaCoverImg;
