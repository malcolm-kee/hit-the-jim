import { m } from '#/paraglide/messages.js';
import { experimentalStaticLocale, getLocale } from '#/paraglide/runtime.js';

import type { Category, Exercise, Reference } from './types.ts';

const EN_SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'builtin:barbell-bench-press': ['BP', 'Flat Bench'],
  'builtin:dumbbell-bench-press': ['DB Bench'],
  'builtin:barbell-incline-bench-press': ['Incline Bench'],
  'builtin:dumbbell-incline-bench-press': ['Incline DB Bench'],
  'builtin:barbell-decline-bench-press': ['Decline Bench'],
  'builtin:dumbbell-fly': ['DB Fly'],
  'builtin:machine-pec-deck': ['Pec Fly'],
  'builtin:weighted-dip': ['Dips'],
  'builtin:barbell-deadlift': ['DL'],
  'builtin:barbell-row': ['BB Row', 'Bent Over Row'],
  'builtin:dumbbell-row': ['DB Row'],
  'builtin:cable-lat-pulldown': ['Lat Pulldown'],
  'builtin:cable-seated-row': ['Seated Cable Row'],
  'builtin:t-bar-row': ['T Bar Row'],
  'builtin:weighted-pull-up': ['Pullup', 'Pull-Up'],
  'builtin:barbell-back-squat': ['Squat', 'Back Squat'],
  'builtin:machine-leg-press': ['Leg Press'],
  'builtin:barbell-front-squat': ['Front Squat'],
  'builtin:barbell-romanian-deadlift': ['RDL'],
  'builtin:machine-hack-squat': ['Hack Squat'],
  'builtin:machine-leg-extension': ['Leg Extension'],
  'builtin:machine-leg-curl': ['Leg Curl', 'Hamstring Curl'],
  'builtin:dumbbell-lunge': ['Lunges'],
  'builtin:dumbbell-bulgarian-split-squat': ['BSS', 'Split Squat'],
  'builtin:barbell-hip-thrust': ['Hip Thrust'],
  'builtin:machine-standing-calf-raise': ['Calf Raise'],
  'builtin:barbell-overhead-press': ['OHP', 'Military Press'],
  'builtin:dumbbell-shoulder-press': ['DB Shoulder Press'],
  'builtin:dumbbell-lateral-raise': ['Side Raise'],
  'builtin:dumbbell-rear-delt-fly': ['Reverse Fly'],
  'builtin:cable-face-pull': ['Face Pull'],
  'builtin:dumbbell-arnold-press': ['Arnold Press'],
  'builtin:barbell-biceps-curl': ['Barbell Curl'],
  'builtin:cable-tricep-pushdown': ['Tricep Pushdown', 'Pushdown'],
  'builtin:dumbbell-biceps-curl': ['DB Curl'],
  'builtin:dumbbell-hammer-curl': ['Hammer Curl'],
  'builtin:ez-bar-curl': ['EZ Bar Curl'],
  'builtin:cable-biceps-curl': ['Cable Curl'],
  'builtin:machine-preacher-curl': ['Preacher Curl'],
  'builtin:barbell-skull-crusher': ['Skull Crusher', 'Skullcrusher'],
  'builtin:dumbbell-overhead-triceps-extension': ['Overhead Triceps Extension'],
  'builtin:barbell-close-grip-bench-press': ['CGBP', 'Close Grip Bench'],
  'builtin:weighted-decline-sit-up': ['Decline Sit-Up'],
  'builtin:cable-woodchopper': ['Woodchopper'],
  'builtin:dumbbell-side-bend': ['Side Bend'],
  'builtin:weighted-russian-twist': ['Russian Twist'],
  'builtin:cable-pallof-press': ['Pallof Press'],
  'builtin:weighted-hanging-knee-raise': ['Hanging Knee Raise'],
};

const ZH_SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'builtin:barbell-bench-press': [
    'Barbell Bench Press',
    'Bench Press',
    'BP',
    '杠铃卧推',
    '槓鈴臥推',
    '槓鈴平板臥推',
  ],
  'builtin:dumbbell-bench-press': [
    'Dumbbell Bench Press',
    'DB Bench',
    '哑铃卧推',
    '啞鈴臥推',
    '啞鈴平板臥推',
  ],
  'builtin:barbell-incline-bench-press': [
    'Barbell Incline Bench Press',
    'Incline Bench',
    '槓鈴上斜臥推',
    '上斜卧推',
  ],
  'builtin:dumbbell-incline-bench-press': [
    'Dumbbell Incline Bench Press',
    'Incline DB Bench',
    '啞鈴上斜臥推',
  ],
  'builtin:barbell-decline-bench-press': [
    'Barbell Decline Bench Press',
    'Decline Bench',
    '槓鈴下斜臥推',
  ],
  'builtin:dumbbell-fly': ['Dumbbell Fly', 'DB Fly', '啞鈴飛鳥'],
  'builtin:cable-fly': ['Cable Fly', '滑轮夹胸', '滑輪夾胸', '绳索夹胸', '繩索夾胸', '龍門架夾胸'],
  'builtin:machine-chest-press': [
    'Machine Chest Press',
    'Chest Press',
    '机械胸推',
    '機械胸推',
    '坐姿推胸机',
    '坐姿推胸機',
  ],
  'builtin:machine-pec-deck': [
    'Machine Pec Deck',
    'Pec Deck',
    '蝴蝶機夾胸',
    '器械夹胸',
    '機械夾胸',
  ],
  'builtin:weighted-dip': [
    'Weighted Dip',
    'Dip',
    'Dips',
    '负重撑体',
    '负重双杠撑体',
    '負重雙槓臂屈伸',
    '負重撐體',
  ],
  'builtin:barbell-deadlift': [
    'Barbell Deadlift',
    'Deadlift',
    'DL',
    '杠铃硬拉',
    '杠铃硬举',
    '槓鈴硬拉',
    '槓鈴硬舉',
    '硬舉',
  ],
  'builtin:barbell-row': ['Barbell Row', 'BB Row', '槓鈴划船', '俯身杠铃划船'],
  'builtin:dumbbell-row': ['Dumbbell Row', 'DB Row', '啞鈴划船', '单臂哑铃划船', '單臂啞鈴划船'],
  'builtin:cable-lat-pulldown': [
    'Cable Lat Pulldown',
    'Lat Pulldown',
    'Pulldown',
    '高位下拉',
    '滑轮下拉',
    '滑輪下拉',
  ],
  'builtin:cable-seated-row': [
    'Cable Seated Row',
    'Seated Cable Row',
    '滑轮坐姿划船',
    '滑輪坐姿划船',
    '繩索坐姿划船',
  ],
  'builtin:t-bar-row': ['T-Bar Row', 'T Bar Row', 'T杠划船', 'T桿划船', 'T槓划船'],
  'builtin:pendlay-row': ['Pendlay Row', '潘德雷划船'],
  'builtin:machine-seated-row': ['Machine Seated Row', '机械坐姿划船', '機械坐姿划船'],
  'builtin:weighted-pull-up': ['Weighted Pull-Up', 'Pull-Up', 'Pullup', '負重引體向上', '引體向上'],
  'builtin:barbell-shrug': ['Barbell Shrug', 'Shrug', '槓鈴聳肩'],
  'builtin:barbell-back-squat': [
    'Barbell Back Squat',
    'Back Squat',
    'Squat',
    '杠铃深蹲',
    '杠铃颈后深蹲',
    '杠铃背蹲举',
    '杠铃后蹲',
    '背蹲举',
    '背蹲舉',
    '槓鈴深蹲',
    '槓鈴後深蹲',
    '槓鈴頸後深蹲',
  ],
  'builtin:machine-leg-press': [
    'Machine Leg Press',
    'Leg Press',
    '腿推机',
    '腿推機',
    '器械倒蹬',
    '机械腿推',
    '機械腿推',
    '倒蹬',
  ],
  'builtin:barbell-front-squat': [
    'Barbell Front Squat',
    'Front Squat',
    '杠铃颈前深蹲',
    '杠铃前蹲举',
    '杠铃前蹲',
    '前蹲举',
    '前蹲舉',
    '槓鈴前深蹲',
    '槓鈴頸前深蹲',
  ],
  'builtin:barbell-romanian-deadlift': [
    'Barbell Romanian Deadlift',
    'Romanian Deadlift',
    'RDL',
    '罗马尼亚硬举',
    '杠铃罗马尼亚硬举',
    '羅馬尼亞硬拉',
    '羅馬尼亞硬舉',
    '槓鈴羅馬尼亞硬舉',
  ],
  'builtin:machine-hack-squat': [
    'Machine Hack Squat',
    'Hack Squat',
    '机械哈克深蹲',
    '機械哈克深蹲',
    '哈克深蹲机',
    '哈克深蹲機',
  ],
  'builtin:machine-leg-extension': [
    'Machine Leg Extension',
    'Leg Extension',
    '机械腿伸展',
    '機械腿伸展',
    '腿伸机',
    '腿伸機',
  ],
  'builtin:machine-leg-curl': [
    'Machine Leg Curl',
    'Leg Curl',
    '机械腿后勾',
    '機械腿後勾',
    '腿彎舉',
    '腿后勾',
  ],
  'builtin:dumbbell-lunge': [
    'Dumbbell Lunge',
    'Lunge',
    '哑铃弓箭步',
    '啞鈴弓步蹲',
    '啞鈴弓箭步',
    '弓箭步',
  ],
  'builtin:dumbbell-bulgarian-split-squat': [
    'Dumbbell Bulgarian Split Squat',
    'Bulgarian Split Squat',
    'BSS',
    '保加利亚单腿蹲',
    '啞鈴保加利亞分腿蹲',
    '保加利亞分腿蹲',
  ],
  'builtin:barbell-hip-thrust': [
    'Barbell Hip Thrust',
    'Hip Thrust',
    '槓鈴臀推',
    '杠铃桥式',
    '槓鈴橋式',
  ],
  'builtin:machine-standing-calf-raise': [
    'Machine Standing Calf Raise',
    'Standing Calf Raise',
    'Calf Raise',
    '机械站姿举踵',
    '機械站姿舉踵',
    '站姿举踵',
    '站姿舉踵',
    '踮脚尖',
    '墊腳尖',
  ],
  'builtin:barbell-overhead-press': [
    'Barbell Overhead Press',
    'Overhead Press',
    'OHP',
    'Military Press',
    '杠铃过头推举',
    '杠铃肩推',
    '杠铃推举',
    '槓鈴肩推',
    '槓鈴過頭推舉',
  ],
  'builtin:dumbbell-shoulder-press': [
    'Dumbbell Shoulder Press',
    'DB Shoulder Press',
    '哑铃推举',
    '啞鈴肩推',
    '啞鈴推舉',
  ],
  'builtin:dumbbell-lateral-raise': [
    'Dumbbell Lateral Raise',
    'Lateral Raise',
    '啞鈴側平舉',
    '側平舉',
  ],
  'builtin:dumbbell-front-raise': ['Dumbbell Front Raise', 'Front Raise', '啞鈴前平舉', '前平舉'],
  'builtin:cable-lateral-raise': ['Cable Lateral Raise', '滑轮侧平举', '滑輪側平舉', '繩索側平舉'],
  'builtin:dumbbell-rear-delt-fly': [
    'Dumbbell Rear Delt Fly',
    'Rear Delt Fly',
    'Reverse Fly',
    '哑铃后三角飞鸟',
    '后三角飞鸟',
    '後三角飛鳥',
    '啞鈴俯身反向飛鳥',
  ],
  'builtin:machine-shoulder-press': [
    'Machine Shoulder Press',
    '机械肩推',
    '機械肩推',
    '器械肩推',
    '坐姿推肩机',
  ],
  'builtin:barbell-upright-row': [
    'Barbell Upright Row',
    'Upright Row',
    '槓鈴直立划船',
    '杠铃提拉',
    '槓鈴提拉',
  ],
  'builtin:cable-face-pull': [
    'Cable Face Pull',
    'Face Pull',
    '滑轮脸拉',
    '滑輪臉拉',
    '滑轮面拉',
    '繩索面拉',
    '脸拉',
    '臉拉',
  ],
  'builtin:dumbbell-arnold-press': [
    'Dumbbell Arnold Press',
    'Arnold Press',
    '阿诺肩推',
    '阿諾肩推',
    '啞鈴阿諾德推舉',
  ],
  'builtin:barbell-biceps-curl': [
    'Barbell Biceps Curl',
    'Barbell Curl',
    '槓鈴二頭彎舉',
    '杠铃弯举',
    '槓鈴彎舉',
  ],
  'builtin:cable-tricep-pushdown': [
    'Cable Tricep Pushdown',
    'Tricep Pushdown',
    'Pushdown',
    '滑轮三头下压',
    '滑輪三頭下壓',
    '繩索三頭下壓',
  ],
  'builtin:dumbbell-biceps-curl': [
    'Dumbbell Biceps Curl',
    'DB Curl',
    '啞鈴二頭彎舉',
    '哑铃弯举',
    '啞鈴彎舉',
  ],
  'builtin:dumbbell-hammer-curl': [
    'Dumbbell Hammer Curl',
    'Hammer Curl',
    '啞鈴錘式彎舉',
    '錘式彎舉',
  ],
  'builtin:ez-bar-curl': [
    'EZ-Bar Curl',
    'EZ Bar Curl',
    '曲杆弯举',
    '曲杆杠铃弯举',
    'W杠弯举',
    'W槓彎舉',
    '曲桿彎舉',
  ],
  'builtin:cable-biceps-curl': [
    'Cable Biceps Curl',
    'Cable Curl',
    '滑轮二头弯举',
    '滑輪二頭彎舉',
    '繩索二頭彎舉',
  ],
  'builtin:machine-preacher-curl': [
    'Machine Preacher Curl',
    'Preacher Curl',
    '机械斜托弯举',
    '機械斜托彎舉',
    '斜托弯举',
    '牧師凳彎舉',
  ],
  'builtin:barbell-skull-crusher': [
    'Barbell Skull Crusher',
    'Skull Crusher',
    '碎颅者',
    '碎顱者',
    '法式推举',
    '法式推舉',
    '槓鈴仰臥臂屈伸',
  ],
  'builtin:dumbbell-overhead-triceps-extension': [
    'Dumbbell Overhead Triceps Extension',
    'Overhead Triceps Extension',
    '哑铃过头三头伸展',
    '過頭三頭伸展',
    '啞鈴頸後臂屈伸',
  ],
  'builtin:barbell-close-grip-bench-press': [
    'Barbell Close-Grip Bench Press',
    'Close-Grip Bench Press',
    'CGBP',
    '杠铃窄握卧推',
    '窄握卧推',
    '槓鈴窄握臥推',
    '槓鈴窄距臥推',
  ],
  'builtin:cable-crunch': ['Cable Crunch', '滑轮卷腹', '滑輪捲腹', '繩索捲腹', '跪姿绳索卷腹'],
  'builtin:machine-ab-crunch': [
    'Machine Ab Crunch',
    'Ab Crunch',
    '机械卷腹',
    '機械捲腹',
    '器械捲腹',
  ],
  'builtin:weighted-decline-sit-up': [
    'Weighted Decline Sit-Up',
    'Decline Sit-Up',
    '負重下斜仰臥起坐',
  ],
  'builtin:cable-woodchopper': [
    'Cable Woodchopper',
    'Woodchopper',
    '滑轮砍柴',
    '滑輪砍柴',
    '繩索伐木轉體',
    '砍柴',
  ],
  'builtin:dumbbell-side-bend': [
    'Dumbbell Side Bend',
    'Side Bend',
    '哑铃侧弯',
    '啞鈴側彎',
    '啞鈴體側屈',
    '侧弯',
  ],
  'builtin:weighted-russian-twist': [
    'Weighted Russian Twist',
    'Russian Twist',
    '負重俄羅斯轉體',
    '俄羅斯轉體',
  ],
  'builtin:cable-pallof-press': [
    'Cable Pallof Press',
    'Pallof Press',
    '绳索帕洛夫抗旋转推举',
    '滑轮帕洛夫抗旋转推举',
    '帕洛夫抗旋转推举',
    '抗旋轉推舉',
  ],
  'builtin:weighted-hanging-knee-raise': [
    'Weighted Hanging Knee Raise',
    'Hanging Knee Raise',
    '负重悬吊抬膝',
    '負重懸吊抬膝',
    '負重懸垂舉膝',
    '悬吊抬膝',
  ],
};

function getSearchAliases(id: string): readonly string[] | undefined {
  // Using `experimentalStaticLocale ?? getLocale()` lets Vite/Rolldown constant-fold
  // the branch and tree-shake `ZH_SEARCH_ALIASES` out of English builds (and vice versa).
  const locale = experimentalStaticLocale ?? getLocale();
  return locale === 'zh' ? ZH_SEARCH_ALIASES[id] : EN_SEARCH_ALIASES[id];
}

function builtinExercise(
  id: string,
  getName: () => string,
  category: Category,
  references?: readonly { url: string; getLabel: () => string }[],
): Exercise {
  const localizedRefs: readonly Reference[] | undefined = references?.map((ref) => ({
    url: ref.url,
    get label() {
      return ref.getLabel();
    },
  }));

  return {
    id,
    get name() {
      return getName();
    },
    category,
    get searchAliases() {
      return getSearchAliases(id);
    },
    ...(localizedRefs ? { references: localizedRefs } : {}),
  };
}

// The full built-in catalog: ~60 curated loaded movements shipped as static app
// data. Built-in Exercises are read-only, ship with the app, and
// have stable well-known `builtin:` ids (identical on every device, so they
// never sync or conflict). Ids, once shipped, are never regenerated or renamed —
// they key past Blocks. Loaded movements only — bodyweight is out of scope, so
// the only "weighted-…" entries are ones you load externally; equipment is folded
// into the name (e.g. "Barbell Row" vs "Dumbbell Row"), not a separate field.
//
// Every built-in carries a `category` (one of the fixed CATEGORIES) — the picker
// browses the catalog by category. `category` stays optional on the
// Exercise *type* so a Custom Exercise needs only a name (CONTEXT.md); a test
// enforces that the built-ins all populate it.
//
// Grouped by category here purely for readability; the picker sorts by name, so
// array order carries no meaning. Curated form-guide References ship on the big
// barbell lifts — read-only, merged under the user's own at display.
export const BUILTIN_EXERCISES: readonly Exercise[] = [
  // ── Chest ──────────────────────────────────────────────────────────────────
  builtinExercise('builtin:barbell-bench-press', () => m.exerciseBarbellBenchPress(), 'chest', [
    {
      url: 'https://stronglifts.com/bench-press/',
      getLabel: () => m.exerciseRefStrongliftsBenchPress(),
    },
  ]),
  builtinExercise('builtin:dumbbell-bench-press', () => m.exerciseDumbbellBenchPress(), 'chest'),
  builtinExercise(
    'builtin:barbell-incline-bench-press',
    () => m.exerciseBarbellInclineBenchPress(),
    'chest',
  ),
  builtinExercise(
    'builtin:dumbbell-incline-bench-press',
    () => m.exerciseDumbbellInclineBenchPress(),
    'chest',
  ),
  builtinExercise(
    'builtin:barbell-decline-bench-press',
    () => m.exerciseBarbellDeclineBenchPress(),
    'chest',
  ),
  builtinExercise('builtin:dumbbell-fly', () => m.exerciseDumbbellFly(), 'chest'),
  builtinExercise('builtin:cable-fly', () => m.exerciseCableFly(), 'chest'),
  builtinExercise('builtin:machine-chest-press', () => m.exerciseMachineChestPress(), 'chest'),
  builtinExercise('builtin:machine-pec-deck', () => m.exerciseMachinePecDeck(), 'chest'),
  builtinExercise('builtin:weighted-dip', () => m.exerciseWeightedDip(), 'chest'),

  // ── Back ───────────────────────────────────────────────────────────────────
  builtinExercise('builtin:barbell-deadlift', () => m.exerciseBarbellDeadlift(), 'back', [
    {
      url: 'https://stronglifts.com/deadlift/',
      getLabel: () => m.exerciseRefStrongliftsDeadlift(),
    },
  ]),
  builtinExercise('builtin:barbell-row', () => m.exerciseBarbellRow(), 'back', [
    {
      url: 'https://stronglifts.com/barbell-row/',
      getLabel: () => m.exerciseRefStrongliftsBarbellRow(),
    },
  ]),
  builtinExercise('builtin:dumbbell-row', () => m.exerciseDumbbellRow(), 'back'),
  builtinExercise('builtin:cable-lat-pulldown', () => m.exerciseCableLatPulldown(), 'back'),
  builtinExercise('builtin:cable-seated-row', () => m.exerciseCableSeatedRow(), 'back'),
  builtinExercise('builtin:t-bar-row', () => m.exerciseTBarRow(), 'back'),
  builtinExercise('builtin:pendlay-row', () => m.exercisePendlayRow(), 'back'),
  builtinExercise('builtin:machine-seated-row', () => m.exerciseMachineSeatedRow(), 'back'),
  builtinExercise('builtin:weighted-pull-up', () => m.exerciseWeightedPullUp(), 'back'),
  builtinExercise('builtin:barbell-shrug', () => m.exerciseBarbellShrug(), 'back'),

  // ── Legs ───────────────────────────────────────────────────────────────────
  builtinExercise('builtin:barbell-back-squat', () => m.exerciseBarbellBackSquat(), 'legs', [
    {
      url: 'https://stronglifts.com/squat/',
      getLabel: () => m.exerciseRefStrongliftsSquat(),
    },
  ]),
  builtinExercise('builtin:machine-leg-press', () => m.exerciseMachineLegPress(), 'legs'),
  builtinExercise('builtin:barbell-front-squat', () => m.exerciseBarbellFrontSquat(), 'legs'),
  builtinExercise(
    'builtin:barbell-romanian-deadlift',
    () => m.exerciseBarbellRomanianDeadlift(),
    'legs',
  ),
  builtinExercise('builtin:machine-hack-squat', () => m.exerciseMachineHackSquat(), 'legs'),
  builtinExercise('builtin:machine-leg-extension', () => m.exerciseMachineLegExtension(), 'legs'),
  builtinExercise('builtin:machine-leg-curl', () => m.exerciseMachineLegCurl(), 'legs'),
  builtinExercise('builtin:dumbbell-lunge', () => m.exerciseDumbbellLunge(), 'legs'),
  builtinExercise(
    'builtin:dumbbell-bulgarian-split-squat',
    () => m.exerciseDumbbellBulgarianSplitSquat(),
    'legs',
  ),
  builtinExercise('builtin:barbell-hip-thrust', () => m.exerciseBarbellHipThrust(), 'legs'),
  builtinExercise(
    'builtin:machine-standing-calf-raise',
    () => m.exerciseMachineStandingCalfRaise(),
    'legs',
  ),

  // ── Shoulders ────────────────────────────────────────────────────────────────
  builtinExercise(
    'builtin:barbell-overhead-press',
    () => m.exerciseBarbellOverheadPress(),
    'shoulders',
    [
      {
        url: 'https://stronglifts.com/overhead-press/',
        getLabel: () => m.exerciseRefStrongliftsOverheadPress(),
      },
    ],
  ),
  builtinExercise(
    'builtin:dumbbell-shoulder-press',
    () => m.exerciseDumbbellShoulderPress(),
    'shoulders',
  ),
  builtinExercise(
    'builtin:dumbbell-lateral-raise',
    () => m.exerciseDumbbellLateralRaise(),
    'shoulders',
  ),
  builtinExercise(
    'builtin:dumbbell-front-raise',
    () => m.exerciseDumbbellFrontRaise(),
    'shoulders',
  ),
  builtinExercise('builtin:cable-lateral-raise', () => m.exerciseCableLateralRaise(), 'shoulders'),
  builtinExercise(
    'builtin:dumbbell-rear-delt-fly',
    () => m.exerciseDumbbellRearDeltFly(),
    'shoulders',
  ),
  builtinExercise(
    'builtin:machine-shoulder-press',
    () => m.exerciseMachineShoulderPress(),
    'shoulders',
  ),
  builtinExercise('builtin:barbell-upright-row', () => m.exerciseBarbellUprightRow(), 'shoulders'),
  builtinExercise('builtin:cable-face-pull', () => m.exerciseCableFacePull(), 'shoulders'),
  builtinExercise(
    'builtin:dumbbell-arnold-press',
    () => m.exerciseDumbbellArnoldPress(),
    'shoulders',
  ),

  // ── Arms ───────────────────────────────────────────────────────────────────
  builtinExercise('builtin:barbell-biceps-curl', () => m.exerciseBarbellBicepsCurl(), 'arms'),
  builtinExercise('builtin:cable-tricep-pushdown', () => m.exerciseCableTricepPushdown(), 'arms'),
  builtinExercise('builtin:dumbbell-biceps-curl', () => m.exerciseDumbbellBicepsCurl(), 'arms'),
  builtinExercise('builtin:dumbbell-hammer-curl', () => m.exerciseDumbbellHammerCurl(), 'arms'),
  builtinExercise('builtin:ez-bar-curl', () => m.exerciseEzBarCurl(), 'arms'),
  builtinExercise('builtin:cable-biceps-curl', () => m.exerciseCableBicepsCurl(), 'arms'),
  builtinExercise('builtin:machine-preacher-curl', () => m.exerciseMachinePreacherCurl(), 'arms'),
  builtinExercise('builtin:barbell-skull-crusher', () => m.exerciseBarbellSkullCrusher(), 'arms'),
  builtinExercise(
    'builtin:dumbbell-overhead-triceps-extension',
    () => m.exerciseDumbbellOverheadTricepsExtension(),
    'arms',
  ),
  builtinExercise(
    'builtin:barbell-close-grip-bench-press',
    () => m.exerciseBarbellCloseGripBenchPress(),
    'arms',
  ),

  // ── Core ───────────────────────────────────────────────────────────────────
  builtinExercise('builtin:cable-crunch', () => m.exerciseCableCrunch(), 'core'),
  builtinExercise('builtin:machine-ab-crunch', () => m.exerciseMachineAbCrunch(), 'core'),
  builtinExercise(
    'builtin:weighted-decline-sit-up',
    () => m.exerciseWeightedDeclineSitUp(),
    'core',
  ),
  builtinExercise('builtin:cable-woodchopper', () => m.exerciseCableWoodchopper(), 'core'),
  builtinExercise('builtin:dumbbell-side-bend', () => m.exerciseDumbbellSideBend(), 'core'),
  builtinExercise('builtin:weighted-russian-twist', () => m.exerciseWeightedRussianTwist(), 'core'),
  builtinExercise('builtin:cable-pallof-press', () => m.exerciseCablePallofPress(), 'core'),
  builtinExercise(
    'builtin:weighted-hanging-knee-raise',
    () => m.exerciseWeightedHangingKneeRaise(),
    'core',
  ),
];

const byId = new Map<string, Exercise>(BUILTIN_EXERCISES.map((e) => [e.id, e]));

/** Resolve an Exercise by id from the built-in catalog (undefined if unknown). */
export function getExercise(id: string): Exercise | undefined {
  return byId.get(id);
}
