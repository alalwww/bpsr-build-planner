import type { ElementId, StatId } from '../types';

// ZTableのAttrId/BuffId → アプリ内 StatId・効果のマッピング定義。
// calculateRawStats.ts / calculateAbilityScore.ts から参照される。

// アビリティツリー(talent-tree.json)の effects[n][0] (EffectType)。
export const TALENT_EFFECT_TYPE_FLAT_STAT = 1; // 平坦ステータス加算
export const TALENT_EFFECT_TYPE_TYPE1_FINAL_PCT = 3; // 型依存の最終%ボーナス(type1使用時のみ)
export const TALENT_EFFECT_TYPE_CONVERSION_RATE = 4; // メインステータス→他ステータスへの変換率ボーナス
export const TALENT_EFFECT_TYPE_SKILL_REPLACEMENT = 6; // スキル置き換え(fromSkillId→toSkillId)

// モジュールエフェクト(modules.json)の effects[n][0] (EffectType)。
export const MOD_EFFECT_TYPE_STAT = 1; // 通常のステータス加算
export const MOD_EFFECT_TYPE_ADAPTIVE = 5; // 適応ステータス・攻撃力(モジュール専用)

// 祈願因子/心相ツリー固定ノード(phantom-factors.json, season-talents.json)の effects[n][0] (EffectType)。
export const PHANTOM_EFFECT_TYPE_STAT = 1; // 平坦ステータス加算・%乗算値
export const PHANTOM_EFFECT_TYPE_BUFF = 3; // BuffId参照(値は buffPars。映痕の極性、第六感等)

// 属性(「全」を除く8属性)ごとの属性攻撃力/属性強度 AttrId → StatId マッピング。
// クラスアビリティの小ノード(weaponGroup:0の共通ノード、例: talentId 20〜27)等で使われる。
export const ELEMENT_ATK_STAT: Record<ElementId, StatId> = {
  fire: 'fireAtk',
  ice: 'iceAtk',
  forest: 'forestAtk',
  thunder: 'thunderAtk',
  wind: 'windAtk',
  rock: 'rockAtk',
  light: 'lightAtk',
  dark: 'darkAtk',
};
// 属性別の属性強度は現状ゲームデータ上に個別AttrIdの使用例がなく、キャンドル
// (料理バフ)による加算のみが実際のソース。属性ボーナス%算出時にallAttrStrと合算する。
export const ELEMENT_ATTR_STR_STAT: Record<ElementId, StatId> = {
  fire: 'fireAttrStr',
  ice: 'iceAttrStr',
  forest: 'forestAttrStr',
  thunder: 'thunderAttrStr',
  wind: 'windAttrStr',
  rock: 'rockAttrStr',
  light: 'lightAttrStr',
  dark: 'darkAttrStr',
};
// 属性強度の収益逓減カーブを経由しない、属性ボーナス%への直接加算(蒼海武器の4枠選択式
// レアステータス・一部装備の固定進化ステータスで確認、attrId 13112〜13172)。
// 単位は他の"実数値/100=%"系(EVO_PCT_ATTR_TO_STAT等)と同じ。闇属性のみ対応するAttrIdが
// ゲームデータ上に存在しないため未対応(Partialなのはこのため)。
export const ELEMENT_BONUS_STAT: Partial<Record<ElementId, StatId>> = {
  fire: 'fireBonus',
  ice: 'iceBonus',
  forest: 'forestBonus',
  thunder: 'thunderBonus',
  wind: 'windBonus',
  rock: 'rockBonus',
  light: 'lightBonus',
};

// アビリティ type=1 効果 (平坦加算) の AttrId → StatId マッピング
export const TALENT_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
  11332: 'atk',
  11342: 'matk',
  11352: 'physicalDef',
  // 回復力(共通の小ノード、例: talentId 47「回復効果」)。
  11792: 'healingPower',
  // 対ボスダメージ軽減(ヘヴィガーディアンR2アビリティ「精鋭の牙」talentId 924)。
  12642: 'bossDamageReduction',
  // 属性攻撃力(個別属性): 全クラス共通の小ノード(例: talentId 20〜27)で使われる。
  11512: ELEMENT_ATK_STAT.fire,
  11522: ELEMENT_ATK_STAT.ice,
  11532: ELEMENT_ATK_STAT.forest,
  11542: ELEMENT_ATK_STAT.thunder,
  11552: ELEMENT_ATK_STAT.wind,
  11562: ELEMENT_ATK_STAT.rock,
  11572: ELEMENT_ATK_STAT.light,
  11582: ELEMENT_ATK_STAT.dark,
};

// アビリティ type=3 効果(BuffId参照)のうち、型(ProfessionTypeKey)によって内容が変わるもの。
// ZTable側に型別のパラメータテーブルがないため、説明文(game-data.json)から手動で値を確定している。
export interface TalentType1OnlyFinalPct {
  stat: StatId;
  value: number; // 単位: 1/10000 (2000 → 20%)
}

// ビートパフォーマーR1アビリティ「変奏」: 響奏型では効果内容が変わる(通常攻撃の変更)ため、
// 最大HP+20%は狂音型(type1)使用時のみ適用する。
export const TALENT_TYPE1_ONLY_FINAL_PCT: Partial<Record<number, TalentType1OnlyFinalPct>> = {
  2207340: { stat: 'maxHp', value: 2000 },
};

// アビリティ type=1 効果のうち、attrIdが「攻撃速度」の%finalバリアント(単位1/10000)のもの。
// atkSpeedPercentはStatId(rawStats)ではなくDerivedStats側の値のため、TALENT_ATTR_TO_STAT/
// IMAGINE_PCT_FINALには乗らず、deriveStats()への直接加算として個別に扱う
// (例: ディバインアーチャー「迅射」talentId 1135、他に talentId 41/42 も同じattrIdを使う)。
//
// 同じattrIdはtype=4(TALENT_EFFECT_TYPE_CONVERSION_RATE)効果でも使われるが、そちらは
// 「ファスト%→攻撃速度%の変換率そのものへのボーナス」という別の意味(例: ストームブレイド/
// ツインストライカー/ゲイルランサー「迅速」talentId 135/301/435「ファスト1%につき攻撃速度+1%」)。
// TALENT_ATTR_TO_STATにはrawStats側のStatIdしか載せられないため、calculateRawStats.tsの
// type=4分岐でこの定数と直接比較し、atkSpeedPerHastePercentBonusとして個別集計する。
export const TALENT_ATK_SPEED_FINAL_PCT_ATTR_ID = 11722;

// アビリティ type=3 効果(BuffId参照)のうち、「会心/ファスト/幸運/器用さ/万能のうち
// 最終値が最も高い1項目」に最終%加算するもの(HP変動/鼓舞と同じ加算方式・単位。
// LIFE_WAVE_VALUES/INSPIRATION_VALUESと同じ%そのままの数値、350ではなく3.5→+3.5%)。
// 型に関わらず常に適用される。
// フロストメイジR1アビリティ「二段増幅」: 該当5ステータスのうち最終値最大の1項目+3.5%。
export const TALENT_HIGHEST_OF_FINAL_PCT: Partial<Record<number, number>> = {
  2204340: 3.5,
};

// アビリティ type=3 効果(BuffId参照)のうち、幸運%1ptあたりの幸運の一撃ダメージ倍率への
// 変換率ボーナス(deriveStats.tsの基礎係数0.25に加算する。単位はconversionRateBonusと同じ
// 直接比率)。2026-08-09不具合報告(ビートパフォーマー「幸運相乗」)を起点に、他クラスの
// 「幸運寄り」R2アビリティも同型の未対応効果がないか全クラス監査して発見。
// - ビートパフォーマー(狂音型/響奏型共通)R2「幸運相乗」(talentId 1338): 幸運1%につき+0.5%。
//   「ブレイブメロディー発動後は変換効率2倍」は戦闘状態依存の条件付き効果のため対象外。
// - フロストメイジR2「玄氷の共鳴」(talentId 255): 幸運2%につき+1%(=+0.5)。
// - ツインストライカーR2(talentId 330): 幸運1%につき+0.8%。「イラプションで幸運の一撃が
//   発生可能になる」は対象スキル限定の条件付き効果のため対象外(この変換率ボーナス自体は
//   スキル限定の記述がないため常時有効と判断)。
// - ヴァーダントオラクルR2(talentId 553): 幸運1%につき+1.5%。
export const TALENT_LUCKY_HIT_DAMAGE_RATIO_BONUS: Partial<Record<number, number>> = {
  2207390: 0.5,
  2204520: 0.5,
  2208310: 0.8,
  2202570: 1.5,
};

// アビリティ type=3 効果(BuffId参照)のうち、型に関わらず常に適用される、特定の1ステータスへの
// 平坦加算。会心回復等、収益逓減カーブを経由しないraw値(EVO_PCT_ATTR_TO_STAT等と同じ単位:
// 100 = 1%)を対象とする効果に使う。
// ビートパフォーマー響奏型R2アビリティ「会心回復」: 会心回復+25%。
// ストームブレイドR2アビリティ「爆裂」: 会心ダメージ+10%。
// ツインストライカーR2アビリティ「炎舞破斬」: 会心ダメージ+8%。
// フロストメイジR2(talentId 255)・ツインストライカーR2(talentId 330)・
// ヴァーダントオラクルR2(talentId 553): 幸運の一撃ダメージ倍率への平坦加算(それぞれ+15%/
// +5%/+5%)。TALENT_LUCKY_HIT_DAMAGE_RATIO_BONUSの変換率ボーナスと同じアビリティの一部
// (2026-08-09不具合報告での全クラス監査で発見)。
// ディバインアーチャーR2(talentId 470)・ヴァーダントオラクルR2(talentId 510):
// 「幸運の一撃が与える最終ダメージ+50%」。いずれも条件付き/スタック消費型の効果(「鋭利消費で
// 勇心+3pt」「共生の印」等)に併記される形で無条件の平坦加算として存在するため、その部分のみ
// 対応する。
export const TALENT_FLAT_PCT_TO_STAT: Partial<Record<number, { stat: StatId; value: number }>> = {
  2207210: { stat: 'critRecoveryBonus', value: 2500 },
  2200540: { stat: 'critDamageBonus', value: 1000 },
  2208520: { stat: 'critDamageBonus', value: 800 },
  2204520: { stat: 'luckyHitDamageBonus', value: 1500 },
  2208310: { stat: 'luckyHitDamageBonus', value: 500 },
  2202570: { stat: 'luckyHitDamageBonus', value: 500 },
  2205680: { stat: 'luckyHitDamageBonus', value: 5000 },
  2202110: { stat: 'luckyHitDamageBonus', value: 5000 },
};

// アビリティ type=3 効果(BuffId参照)のうち、型に関わらず常に適用される、rawStats側の実数値
// ステータスへの平坦加算(TALENT_ATTR_TO_STATのtype=1加算と同じ単位・同じaddStat経路。
// 会心/ファスト等は収益逓減カーブの対象になる)。TALENT_FLAT_PCT_TO_STATとは異なり、
// 対象は「%そのものの最終値」ではなく「カーブ適用前の実数値レーティング」である点に注意。
// 値はシーズン4で4倍に変更された(S3: 2500/6250、収益逓減カーブ係数のK値4倍化に連動)。
// フロストメイジR2アビリティ「高速詠唱」: ファスト+10000(パーマフロスト中の詠唱速度+15%は
// 状態依存の条件付き効果のため対象外)。
// ヘヴィガーディアンR2アビリティ「剛岩精通」: 器用さ+25000(勇壮砦壁の有効中の器用さ+8%は
// 状態依存の条件付き効果のため対象外)。
export const TALENT_RAW_FLAT_TO_STAT: Partial<Record<number, { stat: StatId; value: number }>> = {
  2204640: { stat: 'haste', value: 10000 },
  2201720: { stat: 'mastery', value: 25000 },
};

// アビリティ type=3 効果(BuffId参照)のうち、型に関わらず常に適用される、会心/ファスト/幸運/
// 器用さ/万能いずれか1つの最終%表示値への直接加算(finalPctAddendと同じ単位: 100 = 1%。
// TALENT_HIGHEST_OF_FINAL_PCTの「5ステータス中最大の1項目」ではなく、対象ステータスが
// 固定されている点が異なる)。
// ストームブレイドR2アビリティ「烈風」: 器用さ+6%。
// ヘヴィガーディアンR2アビリティ「幸運の剛岩」: 幸運確率+5%(レジスト反撃の会心+50%は
// スキル固有の条件付き効果のため対象外)。
export const TALENT_FINAL_PCT_ADDEND_TO_STAT: Partial<
  Record<number, { stat: StatId; value: number }>
> = {
  2200560: { stat: 'mastery', value: 600 },
  2201710: { stat: 'luck', value: 500 },
};

// アビリティ type=3 効果(BuffId参照)のうち、基礎ステータス(筋力/知力/敏捷等)の最終実数値が
// 閾値以上の場合のみ有効になる効果(「〇〇がN ptに達すると、…」)。判定に使う実数値は
// %ボーナス・能力共鳴まで適用済みの最終値(キャラクターパネルの表示値)。効果の反映先(kind):
// - finalPctAddend: 会心/ファスト/幸運/器用さ/万能の最終%表示値への直接加算(finalPctAddendと
//   同じ単位: 100 = 1%。TALENT_FINAL_PCT_ADDEND_TO_STATの条件付き版)。
// - flat: rawStatsへの平坦加算(addStatと同じ経路・単位。会心ダメージ等の%系は100 = 1%。
//   TALENT_FLAT_PCT_TO_STATの条件付き版)。
// - atkSpeed: 攻撃速度への直接加算(%そのままの数値。atkSpeedPercentはrawStats/StatIdに
//   存在しないため、TALENT_ATK_SPEED_FINAL_PCT_ATTR_IDのtype=1効果と同じatkSpeedFinalPctAddendに積む)。
// - finalPct: 最大HP/攻撃力等の最終値への%乗算(IMAGINE_PCT_FINALと同じphantomFinalPctバケツ、
//   単位1/10000。メインステータス変換後の値に一度だけ乗算される)。
export type TalentThresholdEffect =
  | { kind: 'finalPctAddend'; stat: StatId; value: number }
  | { kind: 'flat'; stat: StatId; value: number }
  | { kind: 'atkSpeed'; value: number }
  | { kind: 'finalPct'; stat: FinalPctStatId; value: number };

export interface TalentThresholdBonus {
  conditionStat: StatId;
  threshold: number;
  effects: TalentThresholdEffect[];
}

// ヴァーダントオラクルR1アビリティ「万能の息吹」(talentId 539): 知力500pt以上で万能+4%。
// ストームブレイドR1アビリティ「迅雷」(talentId 137): 敏捷500pt以上で会心ダメージ・幸運ダメージ
// (幸運の一撃ダメージ倍率)+5%。
// フロストメイジR1アビリティ「氷恵」(talentId 239): 知力500pt以上で氷属性ボーナス+5%
// (ELEMENT_BONUS_STATと同じ属性ボーナス%への直接加算、単位100 = 1%)。
// ディバインアーチャーR1アビリティ「機敏」(talentId 1134): 敏捷500pt以上で攻撃速度+5%。
// シールドファイターR1アビリティ「HP強化」(talentId 1233): 筋力500pt以上で最大HP+12%
// (ヘヴィガーディアン「癒しの砂」の最大HP+10%と同じ最終値乗算)。
export const TALENT_THRESHOLD_BONUS: Partial<Record<number, TalentThresholdBonus>> = {
  2202430: {
    conditionStat: 'intellect',
    threshold: 500,
    effects: [{ kind: 'finalPctAddend', stat: 'versatility', value: 400 }],
  },
  2200390: {
    conditionStat: 'agility',
    threshold: 500,
    effects: [
      { kind: 'flat', stat: 'critDamageBonus', value: 500 },
      { kind: 'flat', stat: 'luckyHitDamageBonus', value: 500 },
    ],
  },
  2204360: {
    conditionStat: 'intellect',
    threshold: 500,
    effects: [{ kind: 'flat', stat: 'iceBonus', value: 500 }],
  },
  2203340: {
    conditionStat: 'agility',
    threshold: 500,
    effects: [{ kind: 'atkSpeed', value: 5 }],
  },
  2206340: {
    conditionStat: 'strength',
    threshold: 500,
    effects: [{ kind: 'finalPct', stat: 'maxHp', value: 1200 }],
  },
};

// アビリティ type=3 効果(BuffId参照)のうち、最終ファスト%が閾値(%)を超えた分1%につき、
// 攻撃力の一定%を攻撃力最終値へ加算するもの(料理の攻撃力加算と同じく、適応力等の攻撃力アップ系
// バフが乗らない最終値への加算。2026-11-28ユーザー確認)。判定に使うファスト%はHP変動・
// ステ補正まで適用済みの最終値、加算量の基準は料理系の調整(適応力/料理加算)を含まない最終攻撃力で、
// 整数に切り捨てる(いずれも2026-11-28ユーザー確認済み)。
// ディバインアーチャーR2アビリティ「臣狼の爪」(talentId 1106): ファスト35%超過分1%につき
// 攻撃力+0.2%。前半の「臣狼の会心でファスト+2%(5スタック)」は戦闘状態依存のため対象外。
export interface TalentHasteExcessAtkBonus {
  thresholdPercent: number;
  atkPercentPerHastePercent: number;
}
export const TALENT_HASTE_EXCESS_ATK_BONUS: Partial<Record<number, TalentHasteExcessAtkBonus>> = {
  2203070: { thresholdPercent: 35, atkPercentPerHastePercent: 0.2 },
};

// アビリティ type=3 効果(BuffId参照)のうち、会心/幸運等の最終%表示値(HP変動・鼓舞・
// ステ補正等すべての調整が終わった後の値)への乗算ボーナス(単位: 1/10000、1200 → ×1.12)。
// 同じステータスへの複数効果は係数を加算してから1回だけ乗算する(×(1 + Σvalue/10000)。
// 2つ取得で×1.24であり×1.12×1.12ではない。2026-11-28実機計測: 会心7.2%→8.06%→8.92%、
// 17.2%→19.26%→21.32%、幸運5%→4.5%→4%)。
// ストームブレイドR2アビリティ「追撃の風・右刃」(talentId 106)/「追撃の風・左刃」(144):
// 会心+12%・幸運-10%。BuffParは[1200, 1000]で、幸運の減少の符号はデータに無く説明文由来。
// 日本語説明文の「一定確率で」は中国語原文「几率(=率)」の誤訳で、実際は常時効果。
export const TALENT_FINAL_PCT_MULTIPLIER_TO_STAT: Partial<
  Record<number, { stat: StatId; value: number }[]>
> = {
  2200080: [
    { stat: 'crit', value: 1200 },
    { stat: 'luck', value: -1000 },
  ],
  2200460: [
    { stat: 'crit', value: 1200 },
    { stat: 'luck', value: -1000 },
  ],
};

// アビリティ type=3 効果(BuffId参照)のうち、型に関わらず常に適用される、基礎ステータス
// (筋力/知力/敏捷等)への%乗算ボーナス(IMAGINE_PCT_BASEと同じaddPctBonus経路・同じ単位:
// 1/10000)。TALENT_FINAL_PCT_ADDEND_TO_STATとは異なり、対象は収益逓減カーブを経由しない
// 素の基礎ステータスであるため、%表示値ではなく実数値そのものへの乗算として扱う。
// フロストメイジR2アビリティ「知力強化」: 知力+5%。
export const TALENT_BASE_PCT_TO_STAT: Partial<Record<number, { stat: StatId; value: number }>> = {
  2204680: { stat: 'intellect', value: 500 },
};

export const LEVEL_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
};

// 潜在因子 effectType=1 AttrId → StatId マッピング（平坦加算値。末尾が2のIDは加算、4のIDは%乗算のため別扱い）
export const PHANTOM_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
  11322: 'maxHp',
  11352: 'physicalDef',
  11442: 'illusionPower',
  13002: 'allAttrStr',
  13202: 'allAttrResist',
  11802: 'receivedRecovery',
  11812: 'barrierStrength',
};

// 因子 effectType=3(BuffId参照。第六感等のクラス固有効果)のうち、無条件で常時有効な単独ステータスへの
// %ボーナスを持つもの。buffPars内の対象インデックス(paramIndex)のみを対象にする
// (残りのパラメータはスキル固有の副作用のため、他のスキル固有効果と同様にこのアプリの
// 静的ステータスモデルでは対象外)。
// atk/matk/maxHp/physicalDefはメインステータス変換(知力→魔法攻撃力等)を経由する
// "derived"な値のため、raw stat自体への%乗算(addPctBonus)では変換後の分に反映されない
// (2026-09-16不具合報告: ビートパフォーマーX4「魔法攻撃力+6.64%」がG7実測4532→4832なのに
// 4548にしかならなかった。知力由来の魔法攻撃力分に%が反映されていなかったのが原因)。
// IMAGINE_PCT_FINALと同じ「最終値%ボーナス」バケツ(phantomFinalPct)に積むことで、
// mainStat変換後の合計値に一度だけ乗算されるようにする。対象はIMAGINE_PCT_FINALと同じ4種
// (maxHp/atk/matk/physicalDef)に限る。
export interface FactorSingleStatBonus {
  stat: FinalPctStatId;
  paramIndex: number;
}

// S3のビートパフォーマーX4「第六感」(3057040: 魔法攻撃力+p2)が該当していたが、S4の祈願因子では
// データから消えたため削除した。S4の祈願因子で対応付けできるものは現時点では無い
// (S3までの極性因子 3058050〜080 は、S4では映痕の効果になった。AFFIX_POLARITY_EFFECTS)。
// 例: 3057040: { stat: 'matk', paramIndex: 1 }
export const FACTOR_SINGLE_STAT_PCT_BONUS: Partial<Record<number, FactorSingleStatBonus>> = {};

// 潜在レベルアップ AttrId → StatId マッピング
export const PHANTOM_LEVEL_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11442: 'illusionPower',
  11042: 'endurance',
};

// モジュールエフェクト EffectType=1 AttrId → StatId マッピング
export const MOD_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
  11322: 'maxHp',
  11332: 'atk',
  11342: 'matk',
  11352: 'physicalDef',
  13002: 'allAttrStr',
  // 会心ダメージ/会心回復(「集中・会心」等): EVO_PCT_ATTR_TO_STATと同じattrId・同じ単位
  // (100=1%)のrawStats項目のため、他のMOD_ATTR_TO_STATエントリと同様addStat()にそのまま乗る。
  12512: 'critDamageBonus',
  12742: 'critRecoveryBonus',
  // 物理軽減/魔法軽減(「物理耐性」「魔法耐性」)。単位は他の%系attrIdと同じ100=1%。
  // 12562はProfileAttrTable(ZTable)側に表示名を持たないattrIdだが、MOD_ATTR_TO_STATに
  // マッピングすることでformatEffectDesc/tStat側の名前(buildPlanner.stats.*)が使われる
  // ため、ZTableの名前欠落を気にせず解決できる(12512/12742と同じ理由)。
  12562: 'physicalReductionBonus',
  12582: 'magicalReductionBonus',
  // 幸運の一撃ダメージ率(「集中・幸運」等): EVO_PCT_ATTR_TO_STATの12532と同じrawStats項目。
  12532: 'luckyHitDamageBonus',
  // 幸運の一撃回復の倍率(「集中・幸運」等)。12722もProfileAttrTableに表示名を持たない
  // attrIdだが、12562/12582と同じ理由でMOD_ATTR_TO_STAT経由なら問題にならない。
  12722: 'luckyHitRecoveryBonus',
  // 物理防御力無視(「筋力強化」等)。
  11392: 'physicalDefIgnoreBonus',
};

// シーズン固有の「祈り」系ステータスと、対応する FightAttrTable の属性ID(S4時点では映痕
// (phantom-affixes.json)のみが使う)。表示名は game-data の attributes[属性ID] から取る
// (シーズンごとに名称が変わる想定のため、UI文言として固定しない)。
// 祈りダメージ(12692)・祈りダメージ軽減(12702)は AttrNumType=1 で "100=1%"、祈り防御力無視(11472)は実数値。
export const OATH_STAT_ATTR_ID: Partial<Record<StatId, number>> = {
  oathDamageBonus: 12692,
  oathDefIgnore: 11472,
  oathDamageReduction: 12702,
};

// 映痕(S4祈願因子に埋め込むステータス系の映痕、phantom-affixes.json の AffixType=1)のうち、
// 値をそのまま rawStats へ加算するもの(実数値、祈り系は "100=1%" の raw% のまま)。
// %系(筋力/知力/敏捷% → IMAGINE_PCT_BASE、最大HP/攻撃力% → IMAGINE_PCT_FINAL、精錬% →
// PHANTOM_ORDINARY_PCT_ATTR_TO_STAT、攻撃速度/詠唱速度 → 最終%直接加算)の振り分けは stats/affixEffects.ts。
export const AFFIX_FLAT_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
  11352: 'physicalDef',
  11362: 'magicalDef',
  11512: ELEMENT_ATK_STAT.fire,
  11522: ELEMENT_ATK_STAT.ice,
  11532: ELEMENT_ATK_STAT.forest,
  11542: ELEMENT_ATK_STAT.thunder,
  11552: ELEMENT_ATK_STAT.wind,
  11562: ELEMENT_ATK_STAT.rock,
  11572: ELEMENT_ATK_STAT.light,
  11582: ELEMENT_ATK_STAT.dark,
  13202: 'allAttrResist',
  12692: 'oathDamageBonus',
  11472: 'oathDefIgnore',
  12702: 'oathDamageReduction',
};

// 極性の映痕(BuffId 3058050〜080)「任意の方法で獲得した会心値+{p1}、任意の方法で獲得した器用さ-6%」。
// S3までの極性因子と同じBuffIdだが、S4の映痕は buffPars が [増加量] の
// 1要素だけで、減少側は説明文に -6% 固定で書かれている(2026-11-23 ゲームデータ確認)。
// 効果は重複不可で、全因子を通じて同じ効果は最大値の1つだけが反映される(2026-11-23 ユーザー確認)。
export const AFFIX_POLARITY_PENALTY = 600; // -6%(単位 1/10000)
export const AFFIX_POLARITY_EFFECTS: Partial<
  Record<number, { boostStat: StatId; penaltyStat: StatId }>
> = {
  3058050: { boostStat: 'crit', penaltyStat: 'mastery' },
  3058060: { boostStat: 'luck', penaltyStat: 'haste' },
  3058070: { boostStat: 'mastery', penaltyStat: 'luck' },
  3058080: { boostStat: 'haste', penaltyStat: 'crit' },
};

// モジュール専用の「適応」効果 (EffectType=5)。クラスのメインステータス/攻撃タイプに
// 応じて実際のステータスへ加算する。値は数値そのもの(%ではない)。
export const MOD_ADAPTIVE_MAIN_STAT_ATTR_ID = 99005; // 適応筋力/知力/敏捷 → profession.mainStat
export const MOD_ADAPTIVE_ATK_ATTR_ID = 99006; // 適応物理/魔法攻撃力 → profession.attackTypeに応じ atk/matk

// モジュール専用: 詠唱速度の%finalバリアント(「集中・詠唱」等)。攻撃速度側の
// TALENT_ATK_SPEED_FINAL_PCT_ATTR_ID(11722)と同じ理由でStatId(rawStats)を持たず
// castSpeedPercentはDerivedStats側の値のため、MOD_ATTR_TO_STATには含めず
// calculateRawStats()内で個別集計し、deriveStats()へcastSpeedFinalPctAddendとして渡す。
export const MOD_CAST_SPEED_FINAL_PCT_ATTR_ID = 11732;

// 精錬効果(RefineTable)のAttrId。atk/matk/physicalDef/magicalDef本体とは別枠(防御減衰の
// 対象外・被ダメージ計算で別途乗算される値)のため、他の attrId→StatId マップとは異なり
// refineXxx専用の個別定数として定義する。
export const REFINE_ATK_ATTR_ID = 11412; // 精錬物攻 → refinePhysAtk
export const REFINE_MATK_ATTR_ID = 11432; // 精錬魔攻 → refineMagAtk
export const REFINE_DEF_ATTR_ID = 11422; // 精錬防御力 → refineDef
export const REFINE_ENDURANCE_ATTR_ID = 11042; // 精錬耐久 → endurance

// EquipAttrLibTable の AttrId → StatId マッピング。
export const EQUIP_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11442: 'illusionPower',
  11332: 'atk',
  11342: 'matk',
  11352: 'physicalDef',
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
};

// 装着効果(エンチャント) AttrId → StatId マッピング。
// 11502(全属性攻撃力)は atk/matk 両方に加算するため、このマップには含めず別途処理。
export const ENCHANT_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11012: 'strength',
  11022: 'intellect',
  11032: 'agility',
  11042: 'endurance',
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
  // 物理/魔法攻撃力(例: 「荒野カニクモの刻印」matk+38、耳飾り/首飾り/指輪等の装着効果)。
  11332: 'atk',
  11342: 'matk',
};

// 進化ステータス固定効果 AttrId → StatId (fixedEvolutionStats の isPercent=false エントリ用)
export const EVO_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
};

// 実数値/100=%の規約(EquipAttrLibTableのisPercent=true系。会心ダメージ・幸運の一撃ダメージ等)
// を持つステータス。素の実数値ではなく%表記で表示すべき箇所(StatsDetailDialogの追加バフ列、
// PhantomEffectSummaryDialogの合計テーブル等)で共通利用する(2026-08-09不具合報告: +400のような
// 素の実数値がそのまま表示され分かりづらかった)。
// 物理/魔法増強(physicalEnhance/magicalEnhance)は含めない: 収益逓減カーブを経由する"強化度"
// レーティング(会心/ファスト等と同じ性質)であり、実数値をそのまま/100して%表示すると
// カーブ変換後の実際の%とは一致しない(2026-08-12不具合報告)。属性ボーナス(fireBonus等)は
// カーブを経由しない直接加算のためこちらに含める。
export const RAW_PERCENT_STAT_IDS = new Set<StatId>([
  'critDamageBonus',
  'critRecoveryBonus',
  'luckyHitDamageBonus',
  'luckyHitRecoveryBonus',
  'healingPower',
  'receivedRecovery',
  'barrierStrength',
  'breakEfficiency',
  'bossDamageBonus',
  'bossDamageReduction',
  'physicalReductionBonus',
  'magicalReductionBonus',
  'physicalDefIgnoreBonus',
  'damageBonus',
  'oathDamageBonus',
  'oathDamageReduction',
  'fireBonus',
  'iceBonus',
  'forestBonus',
  'thunderBonus',
  'windBonus',
  'rockBonus',
  'lightBonus',
]);

// 進化ステータス固定効果 AttrId → StatId (fixedEvolutionStats の isPercent=true エントリ用。
// 蒼海武器シリーズ等)。対象ステータスはderiveStats側で収益減少曲線を経由しない固定基礎%への
// 直接加算(会心ダメージ/幸運の一撃ダメージ率/会心回復/バリア強度)。
// (会心/幸運/ファスト/器用さ/万能の"%"バリアント、物理・魔法増強の"%"バリアントは
// EVO_PCT_FINAL_ATTR_TO_STAT側を参照)
export const EVO_PCT_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11812: 'barrierStrength',
  12512: 'critDamageBonus',
  12532: 'luckyHitDamageBonus',
  12742: 'critRecoveryBonus',
  11792: 'healingPower',
  11832: 'breakEfficiency',
  12632: 'bossDamageBonus',
  // 魔法軽減(蒼海武器4枠選択式レアステータス)。MOD_ATTR_TO_STATと同じrawStats項目・単位(100=1%)。
  12582: 'magicalReductionBonus',
  // 属性ボーナス%への直接加算(蒼海武器4枠選択式レアステータス・一部固定進化ステータス)。
  13112: 'fireBonus',
  13122: 'iceBonus',
  13132: 'forestBonus',
  13142: 'thunderBonus',
  13152: 'windBonus',
  13162: 'rockBonus',
  13172: 'lightBonus',
};

// 進化ステータス固定効果 AttrId → StatId (fixedEvolutionStats の isPercent=true エントリのうち、
// 会心/幸運/ファスト/器用さ/万能の"%"バリアント。既存のflat系attrId(11112/11132/11122/11142/
// 11152)とgame-data.json上で同名のため、収益逓減カーブ適用後の最終%への直接加算として扱う
// (finalPctAddendと同じ単位: 100 = 1%)。
// 11952(万能)は蒼海武器レアステータスでのみ確認。他4件と同じ命名規則・並び(11712/11782/
// 11932/11942の次)であることからの類推であり、ゲーム内表示での実測未確認。
// 12552/12572(物理/魔法増強の"%"バリアント、蒼海武器等)も同様に、強化薬等由来の実数値が
// 収益逓減カーブを経由して算出された最終%(physicalBoostPercent/magicalBoostPercent)への
// 直接加算として扱う(2026-08-12不具合報告: 従来はphysicalEnhance/magicalEnhanceの実数値へ
// 平坦加算していたため、カーブ通過前の実数値段階で強化薬分と合算されてしまい、収益逓減の
// 影響を余分に受けて過小評価になっていた)。
export const EVO_PCT_FINAL_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11712: 'crit',
  11782: 'luck',
  11932: 'haste',
  11942: 'mastery',
  11952: 'versatility',
  12552: 'physicalEnhance',
  12572: 'magicalEnhance',
};

// 刻印(伝説刻印) AttrId → 最終ステータスへの%乗算(武器/アクセサリのみ・isPercent=true)。
// 2400001/2400002はeffectType=3の特殊関数効果(物理/魔法攻撃力ボーナス)で、意味的には
// 11334/11344と同じ物理/魔法攻撃力%ボーナスのため同じバケツに集約する。
export const AFFIX_STAT_EFFECTS: Record<number, { statId: StatId }> = {
  11334: { statId: 'atk' },
  11344: { statId: 'matk' },
  2400001: { statId: 'atk' },
  2400002: { statId: 'matk' },
};

// 刻印(伝説刻印、単体選択枠) AttrId → rawStatsへの平坦加算。
// 筋力/知力/敏捷(11014/11024/11034)は防具でも%扱いのため IMAGINE_PCT_BASE 側で処理する。
// 11792/11812/11832/12632は収益逓減カーブを経由しない"100=1%"のrawStats項目
// (EVO_PCT_ATTR_TO_STAT/legendaryAffixGroup側と同じ単位)のため、isPercent=trueでも
// そのままaddStatする(表示側のfmtPct(value/100)で%変換する)。
export const LEGENDARY_AFFIX_FLAT_STAT: Partial<Record<number, StatId>> = {
  11322: 'maxHp',
  11352: 'physicalDef',
  13202: 'allAttrResist',
  11792: 'healingPower',
  11812: 'barrierStrength',
  11832: 'breakEfficiency',
  12632: 'bossDamageBonus',
  // 92000(移動速度): isPercent=false・%換算の裏付けがないため、生の値をそのまま加算し
  // %表記なしで表示する(表示側は fmtDec2、下記 StatsDetailDialog 参照)。
  92000: 'moveSpeed',
};

// Base stat (strength/intellect/agility/endurance) percentage bonuses applied to rawStats before deriveStats.
// Unit: 1/10000 (value 600 → 6%).
export const IMAGINE_PCT_BASE: Partial<Record<number, StatId>> = {
  11014: 'strength',
  11024: 'intellect',
  11034: 'agility',
  11044: 'endurance',
};

// Final stat percentage bonuses applied after deriveStats + affix multipliers.
// Unit: 1/10000 (value 3584 → 35.84%).
export const IMAGINE_PCT_FINAL = {
  11324: 'maxHp',
  11334: 'atk',
  11344: 'matk',
  11354: 'physicalDef',
} as const;
export type ImagineFinalStatId = keyof typeof IMAGINE_PCT_FINAL;
// IMAGINE_PCT_FINALの値側('maxHp'/'atk'/'matk'/'physicalDef')の型。他のマップ
// (FACTOR_SINGLE_STAT_PCT_BONUS等)がphantomFinalPctへ積む対象stat名を指定する際に使う。
export type FinalPctStatId = (typeof IMAGINE_PCT_FINAL)[ImagineFinalStatId];
// maxHp(耐久力由来)/atk・matk(メインステータス由来)/physicalDef(筋力由来)は、他のrawStatから
// deriveStats.ts内で変換加算される"derived"な値のため、rawStats自体への%ボーナス
// (addPctBonus)を掛けても変換後の加算分には反映されない。%ボーナスはこの4種に限りFinalPct
// バケツ(phantomFinalPct、mainStat変換後の値に一度だけ乗算)へ振り分ける必要がある
// (2026-09-17不具合報告: cookingBuff.statCorrectionsのmaxHp/atk/matkの%補正が、addPctBonus
// 経由では耐久力/メインステータス由来分に未反映だった)。
export const FINAL_PCT_STAT_IDS = new Set<string>(Object.values(IMAGINE_PCT_FINAL));

// バトルイマジン パッシブの会心/ファスト/幸運/器用さ/万能/レジストは、筋力等と違って%専用の
// AttrIdを持たず、TALENT/MOD/ENCHANT等と同じ実数値レーティングとして加算される(収益減少カーブは
// deriveStats側で一括適用されるため、ここで%として扱うと二重に乗算されてしまう)。
// 11172(レジスト、AttrBlockのAttrAdd)はイマジン「ゴブリン衛士」(id 3914)のパッシブでのみ使用。
// 会心ダメージ等の"raw/100=%"系AttrId(既に%済みの生値)はここには含めない。IMAGINE_RAW_PERCENT_STAT参照。
export const IMAGINE_FLAT_STAT: Partial<Record<number, StatId>> = {
  11112: 'crit',
  11122: 'haste',
  11132: 'luck',
  11142: 'mastery',
  11152: 'versatility',
  11172: 'resist',
};

// バトルイマジン パッシブのうち、収益逓減カーブを経由しない"raw/100=%"規約(RAW_PERCENT_STAT_IDS/
// EVO_PCT_ATTR_TO_STAT等と同じ単位)の生値を持つもの。IMAGINE_FLAT_STATの実数値レーティングとは
// 異なり、addStatで加算した値をそのまま/100して%表示する(SkillTooltip/StatsDetailDialog共通)。
// 12512(会心ダメージ)はイマジン「ムークボス」(id 3923)のパッシブで使用。2026-08-09不具合報告で
// EVO_PCT_ATTR_TO_STAT/MOD_ATTR_TO_STATには既に登録済みなのにイマジン側だけ漏れていたことが発覚し、
// 一旦IMAGINE_FLAT_STATへ追加(実数値レーティングと混同し%表記漏れの原因になっていた)。2026-08-12
// 不具合報告(バリア強度/ブレイク効率/属性ボーナス等も同様に未対応と判明)を機に、"raw/100=%"系を
// このマップへ切り出して集約した。
export const IMAGINE_RAW_PERCENT_STAT: Partial<Record<number, StatId>> = {
  11792: 'healingPower',
  11802: 'receivedRecovery',
  11812: 'barrierStrength',
  11832: 'breakEfficiency',
  12512: 'critDamageBonus',
  13112: ELEMENT_BONUS_STAT.fire,
  13122: ELEMENT_BONUS_STAT.ice,
  13142: ELEMENT_BONUS_STAT.thunder,
  13152: ELEMENT_BONUS_STAT.wind,
  13172: ELEMENT_BONUS_STAT.light,
};

// バトルイマジン パッシブのうち、FightAttrTable直下のAttrIdを持たずBuffId参照でのみ効果が
// 定義されるもの(bufPassiveEffects)。効果文が「固定加算」+「条件付き/スタック式の追加分」の
// 複合になっているケースが大半のため、このマップでは無条件で常時有効な先頭パラメータ
// (paramIndex)のみを対象にする(条件付き/スタック式の残り部分は、他のスキル固有効果と同様に
// このアプリの静的ステータスモデルでは対象外)。
// 3210180(イゴレウス, id 3969): 「会心ダメージ+{p1}(常時)。会心ダメージを与えるたび一定確率で
// +{p2}(0.1秒毎最大1回、5スタックまで、持続2秒)」のp1のみ対応、p2はスタック式のため対象外。
export const IMAGINE_BUF_FLAT_STAT: Partial<Record<number, { stat: StatId; paramIndex: number }>> =
  {
    3210180: { stat: 'critDamageBonus', paramIndex: 0 },
  };

// バトルイマジン パッシブ(BuffId参照)のうち、筋力/知力/敏捷への無条件の%乗算ボーナス
// (IMAGINE_PCT_BASEと同じaddPctBonus経路・単位1/10000)。scope='current'は「現在の型の
// 筋力/知力/敏捷」=メインステータス(profession.mainStat)のみ、scope='all'は筋力・知力・敏捷の
// 3ステータスすべてに加算する。healingParamIndexがあれば、そのパラメータを回復力(healingPower、
// "raw/100=%")へ加算する。
// 3200038(ガトグリフ, id 3971): 「現在の型の筋力/知力/敏捷+{p1}、回復量+{p2}」(2026-12-04不具合報告で
// 対応漏れが発覚)。
// 3210130(天才甘藍大王, id 3955): 「筋力/知力/敏捷+{p1}」+戦闘中10秒ごとのランダム効果。常時効果の
// p1のみを扱う(ランダム効果は戦闘中のみのため対象外)。実測で3ステータスすべてに掛かることを確認
// (2026-12-04)。
export const IMAGINE_BUF_MAIN_STAT_PCT: Partial<
  Record<
    number,
    { scope: 'current' | 'all'; mainStatParamIndex: number; healingParamIndex?: number }
  >
> = {
  3200038: { scope: 'current', mainStatParamIndex: 0, healingParamIndex: 1 },
  3210130: { scope: 'all', mainStatParamIndex: 0 },
};

// バトルイマジン パッシブ(BuffId参照)のうち、攻撃速度/詠唱速度への無条件の直接加算。
// 攻撃速度/詠唱速度%はDerivedStats側の値(StatIdに存在しない)のため、IMAGINE_BUF_FLAT_STATでは
// 表現できず、atkSpeedFinalPctAddend/castSpeedFinalPctAddendへ個別に集計する(単位はモジュール
// 「集中・攻撃速度」等と同じ 100 = 1%)。
// 3210340(ゴブリンセージ, id 3899): 「詠唱速度+{p1} 攻撃速度+{p2}」(S4追加、無条件)。
export const IMAGINE_BUF_SPEED: Partial<
  Record<number, { castParamIndex?: number; atkParamIndex?: number }>
> = {
  3210340: { castParamIndex: 0, atkParamIndex: 1 },
};

// バトルイマジン パッシブ(BuffId参照)のうち、「<ステータス> {p1}pt につき追加で+{p2}、
// 最大{p3}まで」型のボーナス(パラメータは [p1, p2, p3])。p2/p3 は実数値ではなく最終%表示値への
// 直接加算(finalPctAddendと同じ単位: 100 = 1%。例 rank5 [10000,100,1500] = 1万ptごとに+1%、
// 最大+15%)。判定に使う現在の実数値(%ボーナス・俊敏変換まで適用済みの最終実数値)に依存するため、
// calculateRawStatsの最後で実数値確定後に加算する。
// 3210270(幻花の残骸, id 3990): ファスト / 3210280(蝕花の残影, id 3991): 器用さ(S4追加)。
export const IMAGINE_BUF_PCT_PER_RATING: Partial<Record<number, StatId>> = {
  3210270: 'haste',
  3210280: 'mastery',
};

// 心相ツリーの固定ノード(nodeType=1, ordinaryEffect)は大半がスキル固有/条件付き効果
// (このアプリの静的ステータスモデルでは表現不可)だが、一部は単純なステータスボーナスとして
// 表現できる。BuffId(effectType=3の第2要素)ごとに手動で対応付ける。
export type OrdinaryEffectBonus =
  { kind: 'flat'; stat: StatId; value: number } | { kind: 'finalPct'; stat: StatId; value: number };

// シーズン3(潜在心相晶)の対応エントリ(瞬間ブレス/物理防御力+15%/リビルド)は、S4で潜在心相晶が
// 廃止されデータから消えたため削除した。S4祈願心相晶の固定ノードのBuffId参照効果は全て
// 条件付き/スキル固有効果で、現時点で対応付けできるものは無い。
export const ORDINARY_EFFECT_BONUS: Partial<Record<number, OrdinaryEffectBonus>> = {};

// 心相ツリーの固定ノード(nodeType=1)のeffectType=1(attrId直接参照)のうち、%乗算として
// 反映するもの(単位1/10000、addPctBonus経路)。S4祈願心相晶の各ツリーにある「〇〇・精錬」ノード
// (精錬物攻/精錬魔攻/精錬防御力 +1500)が該当する。末尾4のattrIdは他テーブル(IMAGINE_PCT_BASE等)
// と同じく%乗算値の規約のため+15%として扱う(2026-11-23 ゲーム内で+15%を確認済み)。
export const PHANTOM_ORDINARY_PCT_ATTR_TO_STAT: Partial<Record<number, StatId>> = {
  11414: 'refinePhysAtk',
  11434: 'refineMagAtk',
  11424: 'refineDef',
};
