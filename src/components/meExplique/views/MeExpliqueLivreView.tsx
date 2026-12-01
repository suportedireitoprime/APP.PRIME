import React from 'react';
import { MeExpliqueLiveChatView } from './MeExpliqueLiveChatView';

interface Props {
  onVoltar: () => void;
  promptInicialPersonalizado?: string;
}

export const MeExpliqueLivreView: React.FC<Props> = ({ onVoltar, promptInicialPersonalizado }) => {
  return (
    <MeExpliqueLiveChatView
      modo="livre"
      contexto="Conversa Aberta & Dúvidas"
      subtitulo="Pergunte qualquer dúvida de Direito ao vivo para o tutor"
      promptInicialPersonalizado={promptInicialPersonalizado}
      onVoltar={onVoltar}
    />
  );
};
