import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { precoBase, parcelamento, PRECO_MENSAL, PRECO_ANUAL, PRECO_VITALICIO, PRECO_VITALICIO_PROMOCIONAL } from './precos';

describe('preços de assinatura', () => {
  it('mensal custa 29,90 no cartão e no Pix', () => {
    expect(precoBase('mensal')).toBe(29.9);
    expect(precoBase('mensal_pix')).toBe(29.9);
    expect(PRECO_MENSAL).toBe(29.9);
  });

  it('anual custa 89,90 no cartão e no Pix', () => {
    expect(precoBase('anual')).toBe(89.9);
    expect(precoBase('anual_regular_pix')).toBe(89.9);
    expect(PRECO_ANUAL).toBe(89.9);
  });

  it('vitalício custa 149,90 no padrão e 49,90 na promoção Pix ou Cartão', () => {
    expect(precoBase('vitalicio')).toBe(149.9);
    expect(precoBase('vitalicio_pix')).toBe(149.9);
    expect(PRECO_VITALICIO).toBe(149.9);
    expect(precoBase('vitalicio_promocional')).toBe(49.9);
    expect(precoBase('vitalicio_promocional_pix')).toBe(49.9);
    expect(precoBase('vitalicio_89_pix')).toBe(49.9);
    expect(PRECO_VITALICIO_PROMOCIONAL).toBe(49.9);
  });

  it('vitalício promocional parcela em até 3x com juros Asaas', () => {
    const p1 = parcelamento(1, PRECO_VITALICIO_PROMOCIONAL, 3);
    expect(p1.parcelas).toBe(1);
    expect(p1.total).toBe(49.9);

    const p3 = parcelamento(3, PRECO_VITALICIO_PROMOCIONAL, 3);
    expect(p3.parcelas).toBe(3);
    expect(p3.total).toBe(54.04);
    expect(p3.parcela).toBe(18.01);

    // Limitado a 3x se passar número maior
    expect(parcelamento(6, PRECO_VITALICIO_PROMOCIONAL, 3).parcelas).toBe(3);
  });

  it('promoções e planos inexistentes disparam erro', () => {
    expect(() => precoBase('promocao')).toThrow();
    expect(() => precoBase('invalido')).toThrow();
  });

  it('anual à vista não tem juros', () => {
    expect(parcelamento(1, PRECO_ANUAL).total).toBe(89.9);
  });

  it('parcelamento limitado a 6x e cobra juros proporcionais', () => {
    expect(parcelamento(12, PRECO_ANUAL).parcelas).toBe(6);
    expect(parcelamento(6, PRECO_ANUAL).total).toBeGreaterThan(89.9);
  });

  it('asaas-checkout Edge Function aceita os 3 planos oficiais (Cartão e PIX)', () => {
    const checkoutEdgePath = resolve(process.cwd(), 'supabase/functions/asaas-checkout/index.ts');
    const source = readFileSync(checkoutEdgePath, 'utf-8');
    const validPlansMatch = source.match(/const\s+VALID_PLANS\s*=\s*\[([\s\S]*?)\]/);
    expect(validPlansMatch).not.toBeNull();
    const validPlansBlock = validPlansMatch![1];

    for (const requiredPlan of ['mensal', 'anual', 'anual_regular_pix', 'vitalicio', 'vitalicio_pix']) {
      expect(validPlansBlock).toContain(`'${requiredPlan}'`);
    }
    expect(source).not.toContain('Apenas o Vitalício Promocional está ativo');
  });

  it('CheckoutModal mantém tipagem estrita (sem @ts-nocheck) e persistência de sessão do PIX', () => {
    const modalPath = resolve(process.cwd(), 'src/components/assinatura/CheckoutModal.tsx');
    const modalSource = readFileSync(modalPath, 'utf-8');
    expect(modalSource).not.toContain('@ts-nocheck');
    expect(modalSource).toContain('direitoprime:active_pix_checkout:v1');
    expect(modalSource).not.toContain('Com Juros Asaas');
  });
});
