// ZTable 側が未翻訳(空文字)のテキストの補完。元データに訳が入った項目は常にそちらを優先するため、
// 公式訳が入ったあとの再抽出で自動的に置き換わる(その後このファイルの該当エントリは削除してよい)。
//
// 出典: グローバルサーバー公式コミュニティのパッチノート(2026-12、転スラコラボ)。
// パッチノートに無く、公式用語と既存の英語データの言い回しから組み立てた仮訳は「仮訳」と記す。

const accent = (text) => `<style="accent-gn">${text}</style>`;
const PHYSICAL = '<style="physical">Attack DMG</style>';
const MAGIC = '<style="magic">Magic DMG</style>';

// SkillEffectTable.SkillAttrDes の英語版ダメージ式(他のイマジンの英語データと同じ書式)。
const damage = (id, count) =>
  `{*skillpara.damageMerge({${id}},{${count}},"PVEDamageRadio","up")*} ATK/MATK +` +
  `{*skillpara.damageMerge({${id}},{${count}},"PVEFixedParameter","un")*}`;

export const TEXT_FALLBACKS = {
  english: {
    // SkillAoyiTable.Id → テキスト。skillAttrDes は SkillEffectTable.SkillAttrDes と同じ行順
    // (IMAGINE_EFFECT_VALUE_MAP が行indexで参照するため、行の増減・入れ替えは不可)。
    battleImagines: {
      3894: {
        name: 'Storm Dragon Veldora',
        activeSkillName: 'Arcane! Dragon Unleashed',
        description:
          `${accent('Summons')} Storm Dragon Veldora Tempest to deal ${MAGIC}.<br>` +
          `After casting, temporarily increases your ${accent('currently selected attribute')}.`,
        // 行ラベルは仮訳
        skillAttrDes: [
          [
            'Total DMG',
            `${damage('19410400102', 7)}<br>(Resilience Break:{*skillpara.damageMerge({19410400102},{7},"PVEStunnedDamage","un")*})`,
          ],
          ['Selected Attribute Bonus', ''],
          ['Duration', '20s'],
          ['Cooldown', ''],
        ],
      },
      3896: {
        name: 'Rimuru',
        activeSkillName: "Arcane! Rimuru's Form",
        description: [
          `${accent('Transforms into Rimuru')}, replacing your skill set while gaining <linktext=1230><style="ItemQuality_5">Ability Reconstruction</style></linktext>.`,
          `Passive - Magicule Reflux: Has ${accent(6)} Magicule Cores, all of which start as Blue Cores.`,
          `Passive - Soul Friend: When transformed into Rimuru, if ${accent('Arcane! Dragon Unleashed')} is also equipped, that Battle Imagine remains available while transformed.`,
          `${accent('Magisteel Swordsmanship')}: Slashes forward to deal ${PHYSICAL}. This skill has ${accent(3)} hits. After the third hit, restores up to ${accent(2)} Black Cores to Blue Cores.`,
          `① ${accent('Blackflame Rush')}: Consumes ${accent(2)} Blue Cores, converting them into an equal number of Black Cores. Rushes forward and slashes at the target to deal ${PHYSICAL}. After converting a total of ${accent(8)} Blue Cores into Black Cores, unlocks the additional follow-up skill, ${accent('Solarshine Torrent')}.`,
          `${accent('Solarshine Torrent')}: Consumes ${accent(4)} Blue Cores, converting them into an equal number of Black Cores, to deal massive ${PHYSICAL}. Blue Core conversions from this skill do not count toward follow-up skill progression.`,
          `② ${accent('Body Double')}: Summons a Body Double near an enemy target for up to ${accent('16s')} and gains ${accent('Magicule Resonance')}. While the Body Double remains, it only mirrors your Basic Attacks, Blackflame Rush, and its additional follow-up skill, Solarshine Torrent. Any unused ${accent('Magicule Resonance')} is removed when the Body Double disappears.`,
          `${accent('Magicule Resonance')}: Choose to either make the Magicule Core change triggered by your next ${accent('Magisteel Swordsmanship')} take effect one additional time, or gain 1 charge on your next ${accent('Blackflame Rush')}. Lasts ${accent('12s')}.`,
          `③ ${accent('Megiddo')}: Condenses water in the air to form a lens that focuses sunlight, directing the concentrated beam onto a designated area to continuously deal massive ${PHYSICAL} to enemies within range and restoring all Black Cores to Blue Cores. If you have ${accent(6)} Black Cores when casting this skill, a portion of its base CD is refunded.`,
        ].join('<br>'),
        // 行ラベルは仮訳(スキル名は公式)
        skillAttrDes: [
          ['Transformation Cooldown', ''],
          ['[Basic Attack]<br>Basic Attack I', damage('127010102', 1)],
          ['Basic Attack II', damage('127020102', 1)],
          ['Basic Attack III', damage('127030102', 1)],
          ['[Blackflame Rush]<br>Blackflame Rush DMG', damage('127040102', 1)],
          ['Blackflame Rush holds 2 charges<br>Blackflame Rush Charge Time', '6s'],
          ['Solarshine Torrent DMG per Hit', damage('127070102', 1)],
          ['[Body Double]<br>Body Double Cooldown', '30s'],
          ['[Megiddo]<br>Megiddo DMG', damage('12701010101', 10)],
          ['Megiddo CD Refund', ''],
          ['Megiddo Cooldown', '60s'],
        ],
      },
    },
    // AttrDescription.Id → 説明テンプレート。パッチノートは加算値の表記を省いているため、値だけ補った。
    attrDescriptions: {
      2110195:
        `Choose one of Crit, Haste, Luck, Mastery, or Versatility to gain ${accent('+{*Decision.unmarknormal(1)*}')}.<br>` +
        'Crit is selected by default when the skill is equipped. Out of combat, each activation of the current Resonance Skill switches to the next attribute in order: Haste, Luck, Mastery, then Versatility. Attributes can no longer be switched within 5s of casting another skill or after entering combat.',
    },
    // TextDescription.Id → 用語説明。1230 の名称は公式、説明文は仮訳(1219 の英語データの言い回しに準拠)。
    textDescriptions: {
      1230: {
        name: 'Ability Reconstruction',
        description: [
          `Every ${accent(2)} STR/INT/AGI converts to ${accent(1)} ATK.`,
          `Every ${accent(1)} Endurance converts to ${accent(8)} Max HP.`,
          `Every ${accent('1%')} Haste converts to ${accent('1%')} Attack Speed and ${accent('1.5%')} Blackflame Rush cooldown speed.`,
          `Every ${accent('1%')} Versatility grants +${accent('0.35%')} DMG dealt, healing, and shield bonus, and +${accent('0.15%')} DMG Reduction.`,
          `Every ${accent('1%')} Mastery grants +${accent('1.85%')} elemental DMG for Blackflame Rush and Solarshine Torrent.`,
        ].join('<br>'),
      },
    },
  },
};
