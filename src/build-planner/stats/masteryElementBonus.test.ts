import { describe, expect, it } from 'vitest';
import { truncate2 } from '../character/statFormat';
import {
  calculateMasteryFinalPctEffects,
  calculateMasteryStatEffects,
} from './masteryElementBonus';

describe('calculateMasteryStatEffects', () => {
  it('returns no effects for a class/type with no mastery conversion', () => {
    expect(calculateMasteryStatEffects('stormBlade', 'type1', 6)).toEqual([]);
  });

  it('returns no effects when mastery is 0', () => {
    expect(calculateMasteryStatEffects('frostMage', 'type1', 0)).toEqual([]);
  });

  it('applies the flat rate for フロストメイジ氷牙型 (0.65%/pt, no rate boost)', () => {
    const [result] = calculateMasteryStatEffects('frostMage', 'type1', 6);

    expect(result.statId).toBe('iceBonus');
    // 6% * 0.65 = 3.9% → rawStats単位(実数値/100=%)は390
    expect(result.addend).toBeCloseTo(390);
  });

  it('applies the self-boosting rate for フロストメイジ霜天型 (S4: 変換率+3.5%/pt。S3時点のユーザー実測例は+3%/ptで器用さ6%→1.41%)', () => {
    const [result] = calculateMasteryStatEffects('frostMage', 'type2', 6);

    expect(result.statId).toBe('iceBonus');
    // 6 * (0.2 * (1 + 6*3.5/100)) = 1.452% → floor後1.45%
    const displayedPercent = truncate2(result.addend / 100);
    expect(displayedPercent).toBeCloseTo(1.45);
  });

  it('applies the self-boosting rate for ゲイルランサー烈風型', () => {
    const [result] = calculateMasteryStatEffects('galeLancer', 'type1', 10);

    expect(result.statId).toBe('windBonus');
    // S4: 10 * (0.35 * (1 + 10*2.55/100)) = 4.3925%
    expect(result.addend / 100).toBeCloseTo(4.3925);
  });

  it('returns multiple effects for ヴァーダントオラクル威咲型 (森属性ボーナス + バリア強度)', () => {
    const results = calculateMasteryStatEffects('verdantOracle', 'type1', 10);

    expect(results).toHaveLength(2);
    const forest = results.find((r) => r.statId === 'forestBonus');
    const barrier = results.find((r) => r.statId === 'barrierStrength');
    // 10% * 0.75 = 7.5%
    expect(forest!.addend / 100).toBeCloseTo(7.5);
    // 10% * 0.3 = 3%
    expect(barrier!.addend / 100).toBeCloseTo(3);
  });

  it('applies healingPower for ヴァーダントオラクル森癒型 (1%/pt)', () => {
    const [result] = calculateMasteryStatEffects('verdantOracle', 'type2', 10);

    expect(result.statId).toBe('healingPower');
    expect(result.addend / 100).toBeCloseTo(10);
  });

  it('applies barrierStrength for ヘヴィガーディアン剛身型 (2.5%/pt)', () => {
    const [result] = calculateMasteryStatEffects('heavyGuardian', 'type1', 6);

    expect(result.statId).toBe('barrierStrength');
    expect(result.addend / 100).toBeCloseTo(15);
  });

  it('returns no effects for ヘヴィガーディアン剛守型 (レジストダメージ軽減は未実装)', () => {
    expect(calculateMasteryStatEffects('heavyGuardian', 'type2', 6)).toEqual([]);
  });

  it('applies allAttrResistBonus for シールドファイター光砕型/光盾型 (0.2%/pt)', () => {
    const [type1] = calculateMasteryStatEffects('shieldFighter', 'type1', 6);
    const [type2] = calculateMasteryStatEffects('shieldFighter', 'type2', 6);

    expect(type1.statId).toBe('allAttrResistBonus');
    expect(type1.addend / 100).toBeCloseTo(1.2);
    expect(type2.statId).toBe('allAttrResistBonus');
    expect(type2.addend / 100).toBeCloseTo(1.2);
  });
});

describe('calculateMasteryFinalPctEffects', () => {
  it('returns no effects for a class/type with no mastery final-% conversion', () => {
    expect(calculateMasteryFinalPctEffects('verdantOracle', 'type1', 10)).toEqual([]);
  });

  it('returns no effects when mastery is 0', () => {
    expect(calculateMasteryFinalPctEffects('twinStriker', 'type1', 0)).toEqual([]);
  });

  it('returns the atk % bonus for ツインストライカー双炎型 (0.2%/pt, unit 1/10000)', () => {
    const [result] = calculateMasteryFinalPctEffects('twinStriker', 'type1', 10);

    expect(result.statId).toBe('atk');
    // 10% * 0.2 = 2% → 200
    expect(result.bonus).toBe(200);
  });

  // 2026-12-04 実測: 器用さ6% → +1.2%、器用さ21.19% → +4.238%ではなく切り捨て(物攻196で一致)。
  it('truncates the fraction of the bonus (measured: 6% → 120, 21.19% → 423)', () => {
    expect(calculateMasteryFinalPctEffects('twinStriker', 'type1', 6)[0].bonus).toBe(120);
    expect(calculateMasteryFinalPctEffects('twinStriker', 'type1', 21.19)[0].bonus).toBe(423);
  });

  it('returns no effects for ツインストライカー炎舞型 (火属性ボーナスのみ、flat加算側で対応済み)', () => {
    expect(calculateMasteryFinalPctEffects('twinStriker', 'type2', 10)).toEqual([]);
  });
});
