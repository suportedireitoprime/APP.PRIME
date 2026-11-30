import React, { useState, useEffect, memo } from 'react';
import { useLocation } from 'react-router-dom';
import { useSubscription, calcTrial } from '@/hooks/useSubscription';
import { useAuth } from '@/hooks/useAuth';
import { isAdminEmail } from '@/lib/adminEmails';
import { TelaPosTrialView } from '@/components/subscription/TelaPosTrialView';
import useBodyScrollLock from '@/hooks/useBodyScrollLock';

export const TrialExpiredGate = memo(function TrialExpiredGate() {
  // Modelo Freemium: o acesso ao app nunca expira após 3 dias;
  // os limites são aplicados diretamente por função/item com Bottom Sheet.
  return null;
});
