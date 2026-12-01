import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';

export interface GuideCallout {
  num: string;
  label: string;
}

export interface ArtisanGuideStep {
  stepNumber: number;
  phase: 'phase1' | 'phase2' | 'phase3';
  phaseLabel: string;
  title: string;
  screenLocation: string;
  callouts: GuideCallout[];
}

export const ARTISAN_GUIDE_STEPS: ArtisanGuideStep[] = [
  {
    stepNumber: 1,
    phase: 'phase1',
    phaseLabel: '階段一：登記職人',
    title: '步驟 1｜進入「職人專區」',
    screenLocation: '網站頁尾 ／ 職人介紹頁',
    callouts: [
      { num: '①', label: '點網站最底「職人專區（導師登入）」' },
      { num: '②', label: '或於「職人介紹」頁底點「職人／導師專區」按鈕' },
    ],
  },
  {
    stepNumber: 2,
    phase: 'phase1',
    phaseLabel: '階段一：登記職人',
    title: '步驟 2｜填表登記及設定 6 位數 PIN',
    screenLocation: '新職人登記註冊分頁',
    callouts: [
      { num: '①', label: '切換至「新職人登記註冊」' },
      { num: '②', label: '填寫姓名、專長與資歷簡介' },
      { num: '③', label: '輸入手提電話 ＋ 6 位 PIN 碼，按「完成登記」' },
    ],
  },
  {
    stepNumber: 3,
    phase: 'phase1',
    phaseLabel: '階段一：登記職人',
    title: '步驟 3｜上傳頭像並送審簡介',
    screenLocation: '個人簡介與 PIN 碼設定',
    callouts: [
      { num: '①', label: '切換至「個人簡介與 PIN 碼設定」' },
      { num: '②', label: '上傳「職人頭像照片」' },
      { num: '③', label: '按「儲存個人簡介並送交管理員審核」' },
    ],
  },
  {
    stepNumber: 4,
    phase: 'phase2',
    phaseLabel: '階段二：申請開班',
    title: '步驟 4｜查看開放日並開啟申請表',
    screenLocation: '開班申請與課程審核',
    callouts: [
      { num: '①', label: '檢視「工坊開放時段」與「近期開放日」' },
      { num: '②', label: '點「新增開班申請」或直接點開放日按鈕' },
    ],
  },
  {
    stepNumber: 5,
    phase: 'phase2',
    phaseLabel: '階段二：申請開班',
    title: '步驟 5｜填寫課程名稱及課堂成本',
    screenLocation: '開班申請視窗（上半部）',
    callouts: [
      { num: '①', label: '填課程名稱、分類、難度及招生名額' },
      { num: '②', label: '填「每堂導師薪酬」及「原材料成本」（免填學費）' },
    ],
  },
  {
    stepNumber: 6,
    phase: 'phase2',
    phaseLabel: '階段二：申請開班',
    title: '步驟 6｜於月曆選日及點選開放時段',
    screenLocation: '開班申請視窗（月曆與時段區）',
    callouts: [
      { num: '①', label: '在月曆點選管理員已開放的「上課日子」' },
      { num: '②', label: '點選開放時段卡片，並於範圍內自訂實際開課時間與時數' },
    ],
  },
  {
    stepNumber: 7,
    phase: 'phase2',
    phaseLabel: '階段二：申請開班',
    title: '步驟 7｜填寫大綱、上傳封面並送交審批',
    screenLocation: '開班申請視窗（下半部）',
    callouts: [
      { num: '①', label: '填課程簡述、教學大綱與包含材料說明' },
      { num: '②', label: '點「從電腦上傳圖片」或「從媒體庫挑選」設定封面' },
      { num: '③', label: '填寫備註（選填）後按「送交管理員審批」' },
    ],
  },
  {
    stepNumber: 8,
    phase: 'phase3',
    phaseLabel: '階段三：確認上架',
    title: '步驟 8｜職人最後確認核對單',
    screenLocation: '工作台確認提醒 ／ 核對視窗',
    callouts: [
      { num: '①', label: '見提醒橫幅點「立即檢視確認」' },
      { num: '②', label: '核對日子、時間與每堂課堂成本無誤' },
      { num: '③', label: '按「確認無誤，交回管理員安排上架」' },
    ],
  },
];

// --- Crisp 1280x720 Visual-First Annotated Canvas Helpers ---

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fillCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = '#ffffff',
  stroke = '#e0d8d3',
  r = 12,
  lineWidth = 1.5
) {
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function highlightTargetBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 10
) {
  ctx.save();
  drawRoundRect(ctx, x - 4, y - 4, w + 8, h + 8, r + 2);
  ctx.fillStyle = 'rgba(186, 26, 26, 0.08)';
  ctx.fill();
  ctx.strokeStyle = '#ba1a1a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    font?: string;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
  } = {}
) {
  ctx.save();
  ctx.font =
    opts.font || '15px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif';
  ctx.fillStyle = opts.color || '#1b1c1c';
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'top';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  variant: 'primary' | 'secondary' | 'outline' = 'primary'
) {
  const fill =
    variant === 'primary' ? '#8c5e43' : variant === 'secondary' ? '#e8ded8' : '#ffffff';
  const stroke = variant === 'outline' ? '#e0d8d3' : variant === 'secondary' ? '#8c5e43' : '';
  fillCard(ctx, x, y, w, h, fill, stroke, 8, 1.5);
  drawLabel(ctx, label, x + w / 2, y + h / 2, {
    font: 'bold 15px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif',
    color: variant === 'primary' ? '#ffffff' : '#70472d',
    align: 'center',
    baseline: 'middle',
  });
}

function drawInputBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  label: string,
  placeholder: string,
  h = 40
) {
  drawLabel(ctx, label, x, y, {
    font: 'bold 13px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif',
    color: '#51443d',
  });
  fillCard(ctx, x, y + 20, w, h, '#ffffff', '#e0d8d3', 8, 1.2);
  drawLabel(ctx, placeholder, x + 12, y + 20 + h / 2, {
    font: '14px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif',
    color: '#73594c',
    baseline: 'middle',
  });
}

function drawCalloutTag(
  ctx: CanvasRenderingContext2D,
  num: string,
  text: string,
  tagX: number,
  tagY: number,
  targetX: number,
  targetY: number,
  align: 'left' | 'right' = 'left'
) {
  ctx.save();
  ctx.font = 'bold 15px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif';
  const textWidth = ctx.measureText(text).width;
  const pillW = Math.ceil(textWidth + 54);
  const pillH = 38;
  const boxX = align === 'right' ? tagX - pillW : tagX;
  const boxY = tagY - pillH / 2;

  // Connector line + target dot
  const lineStartX = align === 'right' ? boxX : boxX + pillW;
  const lineStartY = tagY;
  ctx.beginPath();
  ctx.moveTo(lineStartX, lineStartY);
  ctx.lineTo(targetX, targetY);
  ctx.strokeStyle = '#ba1a1a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(targetX, targetY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ba1a1a';
  ctx.fill();

  // Tag card
  fillCard(ctx, boxX, boxY, pillW, pillH, '#ba1a1a', '#ffffff', 999, 2.5);

  // Number circle inside tag
  ctx.beginPath();
  ctx.arc(boxX + 20, tagY, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  drawLabel(ctx, num, boxX + 20, tagY + 0.5, {
    font: 'bold 13px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif',
    color: '#ba1a1a',
    align: 'center',
    baseline: 'middle',
  });

  drawLabel(ctx, text, boxX + 40, tagY + 0.5, {
    font: 'bold 15px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif',
    color: '#ffffff',
    baseline: 'middle',
  });
  ctx.restore();
}

function drawCanvasHeader(ctx: CanvasRenderingContext2D, W: number, H: number, title: string, phaseLabel: string) {
  ctx.fillStyle = '#fcf9f8';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f6f3f2';
  ctx.fillRect(0, 0, W, 52);
  ctx.strokeStyle = '#e0d8d3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.lineTo(W, 52);
  ctx.stroke();

  ['#e5989b', '#e9c46a', '#8ab17d'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(28 + idx * 20, 26, 6, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  fillCard(ctx, 102, 12, 160, 28, '#8c5e43', '', 6);
  drawLabel(ctx, phaseLabel, 182, 26, {
    font: 'bold 13px "Noto Sans TC", sans-serif',
    color: '#ffffff',
    align: 'center',
    baseline: 'middle',
  });

  drawLabel(ctx, title, 280, 26, {
    font: 'bold 17px "Noto Sans TC", sans-serif',
    color: '#1b1c1c',
    baseline: 'middle',
  });
}

export function renderWorkflowOverviewCanvas(): HTMLCanvasElement {
  const W = 1280;
  const H = 300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#fcf9f8';
  ctx.fillRect(0, 0, W, H);
  fillCard(ctx, 16, 16, W - 32, H - 32, '#ffffff', '#e0d8d3', 16, 1.5);

  drawLabel(ctx, '導師開班全流程圖解（3 大階段・8 步完成）', 48, 38, {
    font: 'bold 20px serif',
    color: '#1b1c1c',
  });

  const boxes = [
    {
      num: '階段一（步驟 1–3）',
      title: '登記成為職人導師',
      sub: '手機 + 6位PIN註冊 → 上傳頭像送審',
      bg: '#fcf9f8',
      border: '#8c5e43',
    },
    {
      num: '階段二（步驟 4–7）',
      title: '依開放月曆申請開班',
      sub: '填寫課堂成本 → 月曆選日與時段 → 送審',
      bg: '#fcf9f8',
      border: '#8c5e43',
    },
    {
      num: '階段三（步驟 8）',
      title: '職人最後確認上架',
      sub: '核對時間、日子與成本 → 交回管理員上架',
      bg: '#e8ded8',
      border: '#70472d',
    },
  ];

  boxes.forEach((b, i) => {
    const bx = 48 + i * 408;
    fillCard(ctx, bx, 86, 368, 174, b.bg, b.border, 14, 2);
    fillCard(ctx, bx + 22, 108, 168, 30, '#8c5e43', '', 999);
    drawLabel(ctx, b.num, bx + 106, 123, {
      font: 'bold 13px "Noto Sans TC", sans-serif',
      color: '#ffffff',
      align: 'center',
      baseline: 'middle',
    });
    drawLabel(ctx, b.title, bx + 22, 158, {
      font: 'bold 21px serif',
      color: '#1b1c1c',
    });
    drawLabel(ctx, b.sub, bx + 22, 202, {
      font: '14px "Noto Sans TC", sans-serif',
      color: '#51443d',
    });

    if (i < 2) {
      drawLabel(ctx, '➜', bx + 388, 173, {
        font: 'bold 26px sans-serif',
        color: '#8c5e43',
        align: 'center',
        baseline: 'middle',
      });
    }
  });

  return canvas;
}

export function renderArtisanStepMockupCanvas(stepNumber: number): HTMLCanvasElement {
  const W = 1280;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const stepMeta = ARTISAN_GUIDE_STEPS.find((s) => s.stepNumber === stepNumber);
  drawCanvasHeader(
    ctx,
    W,
    H,
    stepMeta?.title || `步驟 ${stepNumber}`,
    stepMeta?.phaseLabel || ''
  );

  if (stepNumber === 1) {
    // Storefront + Artisan Intro + Footer
    fillCard(ctx, 56, 78, W - 112, 62, '#ffffff', '#e0d8d3', 10);
    drawLabel(ctx, '工坊前台網站', 88, 109, { font: 'bold 19px serif', baseline: 'middle' });
    drawLabel(ctx, '首頁    職人介紹    體驗課程    作品藝廊    聯絡預約', 400, 109, {
      font: '15px "Noto Sans TC", sans-serif',
      color: '#51443d',
      baseline: 'middle',
    });

    // Artisan Intro section
    fillCard(ctx, 56, 162, W - 112, 224, '#ffffff', '#e0d8d3', 12);
    drawLabel(ctx, '方法 B：於「職人介紹」頁面底部進入', 88, 190, {
      font: 'bold 18px serif',
      color: '#1b1c1c',
    });
    fillCard(ctx, 88, 232, W - 176, 124, '#fcf9f8', '#e0d8d3', 10);
    drawLabel(ctx, '職人導師線上協作系統', 114, 256, { font: 'bold 16px serif' });
    drawButton(
      ctx,
      114,
      290,
      480,
      46,
      '職人／導師專區（登記開班・查詢課堂成本與按金）',
      'primary'
    );
    highlightTargetBox(ctx, 114, 290, 480, 46, 8);
    drawCalloutTag(ctx, '2', '點擊此按鈕進入專區', 720, 313, 598, 313, 'left');

    // Footer entry
    fillCard(ctx, 56, 412, W - 112, 254, '#f6f3f2', '#e0d8d3', 12);
    drawLabel(ctx, '方法 A：網站最底部頁尾（Footer）固定入口', 88, 442, {
      font: 'bold 18px serif',
      color: '#1b1c1c',
    });
    drawLabel(ctx, '存心・傳意 Timeless Inheritance Mission', 88, 492, {
      font: 'bold 16px serif',
      color: '#70472d',
    });

    const footerLinks = ['體驗課程', '作品藝廊', '會員中心', '職人專區（導師登入）', '管理員後台'];
    let lx = 430;
    footerLinks.forEach((lk, idx) => {
      const target = idx === 3;
      if (target) {
        fillCard(ctx, lx - 12, 540, 212, 44, '#ffffff', '#8c5e43', 8, 2);
        highlightTargetBox(ctx, lx - 12, 540, 212, 44, 8);
      }
      drawLabel(ctx, lk, lx, 562, {
        font: target ? 'bold 15px "Noto Sans TC", sans-serif' : '15px "Noto Sans TC", sans-serif',
        color: target ? '#70472d' : '#73594c',
        baseline: 'middle',
      });
      lx += target ? 228 : 94;
    });
    drawCalloutTag(ctx, '1', '點頁尾「職人專區（導師登入）」', 680, 470, 825, 536, 'left');
  } else if (stepNumber === 2) {
    fillCard(ctx, 290, 74, 700, 616, '#ffffff', '#e0d8d3', 14);
    drawLabel(ctx, '職人導師專區', 640, 96, { font: 'bold 24px serif', align: 'center' });

    fillCard(ctx, 332, 146, 616, 48, '#f6f3f2', '#e0d8d3', 8);
    drawLabel(ctx, '職人登入', 486, 170, {
      font: '15px "Noto Sans TC", sans-serif',
      color: '#51443d',
      align: 'center',
      baseline: 'middle',
    });
    fillCard(ctx, 642, 152, 300, 36, '#ffffff', '#8c5e43', 6, 1.5);
    drawLabel(ctx, '新職人登記註冊', 792, 170, {
      font: 'bold 15px "Noto Sans TC", sans-serif',
      color: '#1b1c1c',
      align: 'center',
      baseline: 'middle',
    });
    highlightTargetBox(ctx, 642, 152, 300, 36, 6);
    drawCalloutTag(ctx, '1', '切換「新職人登記註冊」', 990, 170, 946, 170, 'left');

    fillCard(ctx, 332, 212, 616, 250, '#fcf9f8', '#e0d8d3', 10);
    highlightTargetBox(ctx, 332, 212, 616, 250, 10);
    drawInputBox(ctx, 352, 226, 276, '職人姓名／稱呼 *', '例如：陳清和', 38);
    drawInputBox(ctx, 650, 226, 276, '工藝資歷年數', '3', 38);
    drawInputBox(ctx, 352, 296, 276, '工藝專長領域', '赤陶手拉坯・礦物釉藥 ▼', 38);
    drawInputBox(ctx, 650, 296, 276, '職人代表引言（選填）', '雙手與泥土對話...', 38);
    drawInputBox(ctx, 352, 368, 574, '個人創作背景與簡介', '簡介擅長技法與創作理念...', 64);
    drawCalloutTag(ctx, '2', '填寫個人簡介與專長', 268, 330, 328, 330, 'right');

    drawInputBox(ctx, 332, 480, 296, '手提電話號碼 *', '9123 4567', 42);
    drawInputBox(ctx, 652, 480, 296, '6 位數數字 PIN 碼 *', '• • • • • •', 42);

    drawButton(ctx, 332, 578, 616, 52, '完成登記並進入職人專區', 'primary');
    highlightTargetBox(ctx, 332, 578, 616, 52, 8);
    drawCalloutTag(ctx, '3', '輸入電話+PIN 後按完成', 988, 604, 952, 604, 'left');
  } else if (stepNumber === 3) {
    fillCard(ctx, 56, 78, W - 112, 60, '#ffffff', '#e0d8d3', 10);
    drawButton(ctx, 82, 91, 220, 34, '開班申請與課程審核', 'outline');
    drawButton(ctx, 316, 91, 234, 34, '會計・支薪・按金出入記錄', 'outline');
    drawButton(ctx, 564, 91, 220, 34, '個人簡介與 PIN 碼設定', 'primary');
    highlightTargetBox(ctx, 564, 91, 220, 34, 8);
    drawCalloutTag(ctx, '1', '點此分頁設定個人檔案', 860, 108, 788, 108, 'left');

    fillCard(ctx, 56, 160, 720, 514, '#ffffff', '#e0d8d3', 12);
    drawLabel(ctx, '編輯個人職人簡介', 86, 184, { font: 'bold 20px serif' });
    drawInputBox(ctx, 86, 226, 318, '職人姓名 *', '陳清和', 40);
    drawInputBox(ctx, 426, 226, 318, '專長領域', '赤陶手拉坯・礦物釉藥', 40);
    drawInputBox(ctx, 86, 304, 658, '詳細創作背景與教學簡介', '長期專注本地陶土研發...', 82);

    // Real MediaPickerButton layout: label on left, two buttons on right
    drawLabel(ctx, '職人頭像照片', 86, 444, {
      font: 'bold 13px "Noto Sans TC", sans-serif',
      color: '#51443d',
    });
    drawButton(ctx, 434, 434, 154, 34, '從電腦上傳圖片', 'primary');
    drawButton(ctx, 598, 434, 146, 34, '從媒體庫挑選', 'outline');
    highlightTargetBox(ctx, 434, 434, 310, 34, 8);
    fillCard(ctx, 86, 480, 658, 54, '#fcf9f8', '#e0d8d3', 8);
    drawLabel(ctx, '已選相片預覽區（上傳或挑選後即時顯示縮圖）', 104, 507, {
      font: '12px "Noto Sans TC", sans-serif',
      color: '#73594c',
      baseline: 'middle',
    });
    drawCalloutTag(ctx, '2', '上傳或挑選職人頭像', 820, 451, 748, 451, 'left');

    drawButton(ctx, 86, 558, 320, 48, '儲存個人簡介並送交管理員審核', 'primary');
    highlightTargetBox(ctx, 86, 558, 320, 48, 8);
    drawCalloutTag(ctx, '3', '送交管理員審核公開', 820, 582, 410, 582, 'left');

    fillCard(ctx, 804, 160, W - 860, 260, '#ffffff', '#e0d8d3', 12);
    drawLabel(ctx, '更換 6 位數 PIN 碼', 832, 184, { font: 'bold 18px serif' });
    drawInputBox(ctx, 832, 228, W - 916, '目前 PIN 碼', '• • • • • •', 38);
    drawInputBox(ctx, 832, 298, W - 916, '新設 PIN 碼', '• • • • • •', 38);
    drawButton(ctx, 832, 370, W - 916, 36, '確認修改 PIN 碼', 'outline');
  } else if (stepNumber === 4) {
    fillCard(ctx, 56, 78, W - 112, 186, '#ffffff', '#e0d8d3', 12);
    drawLabel(ctx, '職人工作台', 88, 98, { font: '13px "Noto Sans TC", sans-serif', color: '#73594c' });
    drawLabel(ctx, '陳清和 導師', 88, 122, { font: 'bold 26px serif' });
    drawButton(ctx, W - 440, 100, 176, 44, '+ 新增開班申請', 'primary');
    highlightTargetBox(ctx, W - 440, 100, 176, 44, 8);
    drawButton(ctx, W - 250, 100, 162, 44, '同步最新進度', 'outline');
    drawCalloutTag(ctx, '2', '點此開新申請表', 750, 122, W - 444, 122, 'right');

    const kpis = ['待確認方案：0 門', '待審批：1 門', '已上架：2 門', '在押按金：HK$ 2,000'];
    kpis.forEach((k, i) => {
      fillCard(ctx, 88 + i * 282, 184, 266, 58, '#fcf9f8', '#e0d8d3', 8);
      drawLabel(ctx, k, 221 + i * 282, 213, {
        font: 'bold 15px "Noto Sans TC", sans-serif',
        color: '#70472d',
        align: 'center',
        baseline: 'middle',
      });
    });

    fillCard(ctx, 56, 290, W - 112, 340, '#ffffff', '#e0d8d3', 12);
    drawLabel(ctx, '工坊開放申請日子與開課時段一覽', 88, 318, { font: 'bold 20px serif' });
    drawButton(ctx, W - 280, 314, 192, 42, '+ 依開放時段申請開班', 'primary');

    drawLabel(ctx, '工坊開放時段：', 88, 392, {
      font: 'bold 14px "Noto Sans TC", sans-serif',
      color: '#73594c',
    });
    ['早班 10:00-13:00', '午班 14:00-17:00', '晚班 19:00-21:30'].forEach((sl, i) => {
      fillCard(ctx, 214 + i * 212, 378, 198, 42, '#fcf9f8', '#e0d8d3', 8);
      drawLabel(ctx, sl, 313 + i * 212, 399, {
        font: 'bold 13px "Noto Sans TC", sans-serif',
        color: '#70472d',
        align: 'center',
        baseline: 'middle',
      });
    });

    drawLabel(ctx, '近期開放日：', 88, 474, {
      font: 'bold 14px "Noto Sans TC", sans-serif',
      color: '#73594c',
    });
    ['2026-12-05 (六)', '2026-12-06 (日)', '2026-12-12 (六)', '2026-12-13 (日)'].forEach(
      (dt, i) => {
        fillCard(ctx, 214 + i * 186, 458, 170, 42, '#fcf9f8', '#8c5e43', 8);
        drawLabel(ctx, dt, 299 + i * 186, 479, {
          font: 'bold 13px "Noto Sans TC", sans-serif',
          color: '#70472d',
          align: 'center',
          baseline: 'middle',
        });
      }
    );
    highlightTargetBox(ctx, 214, 458, 728, 42, 8);
    drawCalloutTag(ctx, '1', '先看開放時段或直接點開放日帶入', 580, 568, 580, 504, 'left');
  } else if (stepNumber === 5) {
    fillCard(ctx, 180, 74, 920, 614, '#ffffff', '#e0d8d3', 14);
    drawLabel(ctx, '填寫新開班課程申請', 218, 98, { font: 'bold 21px serif' });
    fillCard(ctx, 218, 138, 844, 46, '#f6f3f2', '#e0d8d3', 8);
    drawLabel(ctx, '註：對外上課學費由管理員制定，導師只需填寫每堂課堂成本價格。', 236, 161, {
      font: '13px "Noto Sans TC", sans-serif',
      color: '#70472d',
      baseline: 'middle',
    });

    highlightTargetBox(ctx, 218, 200, 844, 152, 10);
    drawInputBox(ctx, 228, 208, 404, '課程名稱 *', '赤陶手拉坯：日常溫潤飯碗與小鉢', 38);
    drawInputBox(ctx, 650, 208, 404, '工藝分類 *', '陶藝拉坯 ▼', 38);
    drawInputBox(ctx, 228, 278, 404, '適合難度程度', '初學入門 ▼', 38);
    drawInputBox(ctx, 650, 278, 404, '最大招生名額（人） *', '6', 38);
    drawCalloutTag(ctx, '1', '填課程名稱及名額', 165, 276, 214, 276, 'right');

    fillCard(ctx, 218, 378, 844, 216, '#fcf9f8', '#8c5e43', 10, 1.5);
    highlightTargetBox(ctx, 218, 378, 844, 216, 10);
    drawLabel(ctx, '此課程專屬課堂成本與導師薪酬 (HK$)', 240, 400, {
      font: 'bold 15px "Noto Sans TC", sans-serif',
      color: '#70472d',
    });
    drawLabel(ctx, '每堂合計：HK$ 1,200', 1040, 400, {
      font: 'bold 16px serif',
      color: '#70472d',
      align: 'right',
    });

    drawInputBox(ctx, 240, 440, 256, '每堂導師薪酬 (HK$) *', '900', 42);
    drawInputBox(ctx, 512, 440, 256, '每堂原材料成本 (HK$)', '300', 42);
    drawInputBox(ctx, 784, 440, 256, '每堂課堂總成本／支薪', '1200', 42);
    fillCard(ctx, 240, 524, 800, 46, '#ffffff', '#e0d8d3', 8);
    drawLabel(ctx, '選填：亦可依不同上課日期個別調整堂次成本', 258, 547, {
      font: '13px "Noto Sans TC", sans-serif',
      color: '#51443d',
      baseline: 'middle',
    });
    drawCalloutTag(ctx, '2', '填導師薪酬與材料費', 165, 486, 214, 486, 'right');

    drawInputBox(ctx, 218, 610, 844, '建議上課地點', '將軍澳工坊本館 ▼', 38);
  } else if (stepNumber === 6) {
    fillCard(ctx, 130, 74, 1020, 616, '#ffffff', '#e0d8d3', 14);
    drawLabel(ctx, '1. 選擇上課日子（月曆已標示工坊開放日） *', 168, 96, {
      font: 'bold 16px "Noto Sans TC", sans-serif',
      color: '#70472d',
    });

    fillCard(ctx, 168, 128, 944, 270, '#fcf9f8', '#e0d8d3', 10);
    highlightTargetBox(ctx, 168, 128, 944, 270, 10);
    drawLabel(ctx, '2026 年 12 月', 640, 146, { font: 'bold 17px serif', align: 'center' });

    const days = ['日', '一', '二', '三', '四', '五', '六'];
    days.forEach((d, i) => {
      drawLabel(ctx, d, 244 + i * 130, 178, {
        font: 'bold 13px "Noto Sans TC", sans-serif',
        color: i === 0 ? '#ba1a1a' : '#73594c',
        align: 'center',
      });
    });

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 7; c++) {
        const dayNum = 6 + r * 7 + c;
        const cx = 184 + c * 130;
        const cy = 204 + r * 90;
        const isSelected = dayNum === 12 || dayNum === 19;
        const isOpen = isSelected || dayNum === 6 || dayNum === 13 || dayNum === 18;
        fillCard(
          ctx,
          cx,
          cy,
          120,
          78,
          isSelected ? '#8c5e43' : isOpen ? '#ffffff' : '#f6f3f2',
          isSelected ? '#70472d' : isOpen ? '#8c5e43' : '#e0d8d3',
          8,
          isOpen ? 1.5 : 1
        );
        drawLabel(ctx, `${dayNum}`, cx + 12, cy + 12, {
          font: 'bold 15px sans-serif',
          color: isSelected ? '#ffffff' : c === 0 ? '#ba1a1a' : '#1b1c1c',
        });
        drawLabel(ctx, isSelected ? '已選取 ✓' : isOpen ? '開放申請' : '未開放', cx + 12, cy + 48, {
          font: '12px "Noto Sans TC", sans-serif',
          color: isSelected ? '#ffffff' : isOpen ? '#70472d' : '#9e958f',
        });
      }
    }
    drawCalloutTag(ctx, '1', '點選開放日子', 120, 260, 164, 260, 'right');

    // Step 2: Time Slots
    fillCard(ctx, 168, 420, 944, 232, '#fcf9f8', '#e0d8d3', 10);
    highlightTargetBox(ctx, 168, 420, 944, 232, 10);
    drawLabel(ctx, '2. 選擇開課時段（點擊即自動帶入時間） *', 194, 440, {
      font: 'bold 16px "Noto Sans TC", sans-serif',
      color: '#70472d',
    });

    const slots = [
      { t: '早班', d: '10:00-13:00 (3 小時)', sel: false, warn: false },
      { t: '午班', d: '14:00-17:00 (3 小時)', sel: true, warn: false },
      { t: '晚班', d: '19:00-21:30 (2.5 小時)', sel: false, warn: true },
    ];
    slots.forEach((s, i) => {
      const sx = 194 + i * 302;
      fillCard(
        ctx,
        sx,
        482,
        286,
        138,
        s.sel ? '#8c5e43' : s.warn ? '#f6f3f2' : '#ffffff',
        '#8c5e43',
        10,
        1.5
      );
      drawLabel(ctx, s.t, sx + 20, 506, {
        font: 'bold 18px "Noto Sans TC", sans-serif',
        color: s.sel ? '#ffffff' : '#1b1c1c',
      });
      if (s.sel) {
        drawLabel(ctx, '已選用 ✓', sx + 266, 508, {
          font: 'bold 13px "Noto Sans TC", sans-serif',
          color: '#ffffff',
          align: 'right',
        });
      } else if (s.warn) {
        drawLabel(ctx, '部分日未開放', sx + 266, 508, {
          font: 'bold 12px "Noto Sans TC", sans-serif',
          color: '#ba1a1a',
          align: 'right',
        });
      }
      drawLabel(ctx, s.d, sx + 20, 556, {
        font: '15px "Noto Sans TC", sans-serif',
        color: s.sel ? '#ffffff' : '#70472d',
      });
    });
    drawCalloutTag(ctx, '2', '點選「開課時段」卡片', 120, 540, 164, 540, 'right');
  } else if (stepNumber === 7) {
    // Accurate Step 7 Modal Bottom Layout matching ArtisanPortal.tsx & MediaPickerButton.tsx
    fillCard(ctx, 180, 68, 920, 630, '#ffffff', '#e0d8d3', 14);

    // Modal Header
    drawLabel(ctx, '填寫新開班課程申請', 218, 96, {
      font: 'bold 20px serif',
      baseline: 'middle',
    });
    drawLabel(ctx, '✕', 1054, 96, {
      font: 'bold 18px sans-serif',
      color: '#51443d',
      align: 'center',
      baseline: 'middle',
    });
    ctx.strokeStyle = '#e0d8d3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(180, 122);
    ctx.lineTo(1100, 122);
    ctx.stroke();

    // 1. Summary, Syllabus, Materials
    highlightTargetBox(ctx, 218, 138, 844, 246, 10);
    drawInputBox(ctx, 228, 144, 824, '課程簡述（列表簡介）', '輸入 1–2 句課程亮點...', 42);
    drawInputBox(
      ctx,
      228,
      214,
      824,
      '詳細課程內容與教學大綱',
      '說明每堂節奏、教學步驟與作品領取安排...',
      68
    );
    drawInputBox(
      ctx,
      228,
      310,
      824,
      '包含材料與工具說明',
      '含天然陶土、礦物釉藥、窯燒費、工作圍裙與茶點  ▼',
      40
    );
    drawCalloutTag(ctx, '1', '填寫簡介、大綱與材料', 165, 250, 214, 250, 'right');

    // 2. Real MediaPickerButton Row: label left + two buttons right
    drawLabel(ctx, '課程封面圖片', 218, 412, {
      font: 'bold 13px "Noto Sans TC", sans-serif',
      color: '#51443d',
      baseline: 'middle',
    });
    drawButton(ctx, 738, 394, 162, 36, '從電腦上傳圖片', 'primary');
    drawButton(ctx, 910, 394, 152, 36, '從媒體庫挑選', 'outline');
    highlightTargetBox(ctx, 738, 394, 324, 36, 8);
    fillCard(ctx, 218, 440, 844, 52, '#fcf9f8', '#e0d8d3', 8);
    drawLabel(ctx, '封面預覽圖（上傳或挑選後即顯示縮圖）', 236, 466, {
      font: '12px "Noto Sans TC", sans-serif',
      color: '#73594c',
      baseline: 'middle',
    });
    drawCalloutTag(ctx, '2', '上傳或由媒體庫選封面', 1094, 412, 1066, 412, 'left');

    // Review Note Input
    drawInputBox(
      ctx,
      218,
      504,
      844,
      '給管理員的審批說明／修改備註（選填）',
      '例如：新增兩天週末場次並微調材料成本...',
      40
    );

    // Modal Footer Divider + Buttons
    ctx.strokeStyle = '#e0d8d3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(180, 622);
    ctx.lineTo(1100, 622);
    ctx.stroke();

    drawButton(ctx, 782, 638, 96, 44, '取消', 'outline');
    drawButton(ctx, 890, 638, 172, 44, '送交管理員審批', 'primary');
    highlightTargetBox(ctx, 890, 638, 172, 44, 8);
    drawCalloutTag(ctx, '3', '按「送交管理員審批」', 1094, 660, 1066, 660, 'left');
  } else {
    // Step 8: Pending confirmation banner + modal
    fillCard(ctx, 56, 74, W - 112, 74, '#e8ded8', '#8c5e43', 10, 1.5);
    drawLabel(ctx, '您有 1 個課程方案正等待您作最後確認！', 88, 92, {
      font: 'bold 16px "Noto Sans TC", sans-serif',
    });
    drawLabel(ctx, '請核對管理員審批後之開課時間、日子與每堂課堂成本價格。', 88, 120, {
      font: '13px "Noto Sans TC", sans-serif',
      color: '#51443d',
    });
    drawButton(ctx, W - 246, 91, 160, 40, '立即檢視確認', 'primary');
    highlightTargetBox(ctx, W - 246, 91, 160, 40, 8);
    drawCalloutTag(ctx, '1', '點「立即檢視確認」', 915, 111, W - 250, 111, 'right');

    fillCard(ctx, 220, 174, 840, 506, '#ffffff', '#8c5e43', 14, 2);
    drawLabel(ctx, '職人最後確認核對單', 258, 200, { font: 'bold 21px serif' });

    fillCard(ctx, 258, 244, 764, 226, '#fcf9f8', '#e0d8d3', 10);
    highlightTargetBox(ctx, 258, 244, 764, 226, 10);
    const items = [
      ['課程名稱：', '赤陶手拉坯：日常溫潤飯碗與小鉢'],
      ['開課時間：', '14:00-17:00 (3 小時)'],
      ['上課日子（共 2 堂）：', '2026-12-12 (六)、2026-12-19 (六)'],
      ['上課地點與名額：', '將軍澳工坊本館 · 上限 6 人'],
      ['每堂課堂成本價格：', 'HK$ 1,200（導師薪酬 HK$ 900 + 材料 HK$ 300）'],
    ];
    items.forEach(([k, v], i) => {
      const ry = 266 + i * 40;
      drawLabel(ctx, k, 282, ry, {
        font: '14px "Noto Sans TC", sans-serif',
        color: i === 4 ? '#70472d' : '#73594c',
      });
      drawLabel(ctx, v, 998, ry, {
        font: i === 4 ? 'bold 15px "Noto Sans TC", sans-serif' : 'bold 14px "Noto Sans TC", sans-serif',
        color: i === 4 ? '#70472d' : '#1b1c1c',
        align: 'right',
      });
    });
    drawCalloutTag(ctx, '2', '核對日期時間與課酬', 195, 356, 254, 356, 'right');

    drawInputBox(ctx, 258, 490, 764, '職人確認備註（選填）', '時間、日子與成本確認無誤', 40);

    drawButton(ctx, 412, 598, 236, 48, '需調整內容並退回審批', 'outline');
    drawButton(ctx, 666, 598, 356, 48, '確認無誤，交回管理員安排上架', 'primary');
    highlightTargetBox(ctx, 666, 598, 356, 48, 8);
    drawCalloutTag(ctx, '3', '按此確認交回上架', 1058, 622, 1026, 622, 'left');
  }

  return canvas;
}

export function renderWorkflowOverviewDataUrl(): string {
  return renderWorkflowOverviewCanvas().toDataURL('image/png');
}

export function renderArtisanStepMockupDataUrl(stepNumber: number): string {
  return renderArtisanStepMockupCanvas(stepNumber).toDataURL('image/png');
}

async function canvasToPngUint8Array(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('無法轉換步驟圖片');
  }
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

export interface CustomStepScreenshot {
  dataUrl: string;
  uint8Array: Uint8Array;
  width: number;
  height: number;
  imageType: 'png' | 'jpg';
  fileName: string;
}

export async function fileToCustomStepScreenshot(file: File): Promise<CustomStepScreenshot> {
  const buffer = await file.arrayBuffer();
  const uint8Array = new Uint8Array(buffer);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.readAsDataURL(file);
  });

  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 1280,
        height: img.naturalHeight || 720,
      });
    img.onerror = () => resolve({ width: 1280, height: 720 });
    img.src = dataUrl;
  });

  const lower = file.name.toLowerCase();
  const imageType: 'png' | 'jpg' =
    file.type.includes('jpeg') || file.type.includes('jpg') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'jpg'
      : 'png';

  return {
    dataUrl,
    uint8Array,
    width: dims.width,
    height: dims.height,
    imageType,
    fileName: file.name,
  };
}

export async function exportArtisanGuideToDocx(options?: {
  brandName?: string;
  customScreenshots?: Record<number, CustomStepScreenshot>;
}): Promise<void> {
  const brand = options?.brandName?.trim() || '存心・傳意 工坊';
  const customMap = options?.customScreenshots || {};
  const generatedDate = new Date().toISOString().slice(0, 10);

  const overviewBytes = await canvasToPngUint8Array(renderWorkflowOverviewCanvas());

  const children: Array<Paragraph> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 40 },
      children: [
        new TextRun({
          text: brand,
          bold: true,
          size: 24,
          color: '8C5E43',
          font: 'Microsoft JhengHei',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: '導師圖解操作手冊：職人登記至申請開班',
          bold: true,
          size: 34,
          color: '1B1C1C',
          font: 'Microsoft JhengHei',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new ImageRun({
          type: 'png',
          data: overviewBytes,
          transformation: {
            width: 610,
            height: Math.round((300 / 1280) * 610),
          },
        }),
      ],
    }),
  ];

  for (const step of ARTISAN_GUIDE_STEPS) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        keepNext: true,
        spacing: { before: 200, after: 60 },
        children: [
          new TextRun({
            text: `${step.title}  `,
            bold: true,
            size: 25,
            color: '1B1C1C',
            font: 'Microsoft JhengHei',
          }),
          new TextRun({
            text: `（${step.screenLocation}）`,
            size: 19,
            color: '73594C',
            font: 'Microsoft JhengHei',
          }),
        ],
      })
    );

    const customShot = customMap[step.stepNumber];
    let imgData: Uint8Array;
    let imgType: 'png' | 'jpg' = 'png';
    let targetWidth = 610;
    let targetHeight = Math.round((720 / 1280) * 610);

    if (customShot) {
      imgData = customShot.uint8Array;
      imgType = customShot.imageType;
      const ratio = customShot.height / Math.max(1, customShot.width);
      targetWidth = 610;
      targetHeight = Math.min(430, Math.max(180, Math.round(610 * ratio)));
    } else {
      const canvas = renderArtisanStepMockupCanvas(step.stepNumber);
      imgData = await canvasToPngUint8Array(canvas);
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: true,
        spacing: { before: 40, after: 60 },
        children: [
          new ImageRun({
            type: imgType,
            data: imgData,
            transformation: {
              width: targetWidth,
              height: targetHeight,
            },
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        spacing: { after: 140 },
        children: step.callouts.flatMap((c, idx) => [
          new TextRun({
            text: `${c.num} `,
            bold: true,
            size: 20,
            color: 'BA1A1A',
            font: 'Microsoft JhengHei',
          }),
          new TextRun({
            text: `${c.label}${idx < step.callouts.length - 1 ? '　｜　' : ''}`,
            size: 19,
            color: '51443D',
            font: 'Microsoft JhengHei',
          }),
        ]),
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${brand}_導師圖解操作手冊_${generatedDate}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
