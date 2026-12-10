import {DEFAULT_AVATAR} from './export-avatar.mjs?v=assets-2';
import {jacketSources} from './jacket-assets.mjs';
import {presentBestCard} from './best-card.mjs?v=fc-badge';

const columns = 5;
const margin = 28;
const cellWidth = 278;
const gap = 18;
const coverSize = 82;
const cardHeight = 116;
const footerHeight = 26;
const rowHeight = cardHeight + gap;
const headingHeight = 50;
const cardFont = 'Arial, "Noto Sans SC", sans-serif';

async function loadJacket(chart) {
  for (const url of jacketSources(chart,{canvas:true})) {
    const image=await loadImage(url);
    if(image) return image;
  }
  return null;
}

function loadImage(url) {
  return new Promise(resolve => {
    const image = new Image();
    const timer = setTimeout(() => finish(null), 9000);
    function finish(value) {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      if (!value) image.removeAttribute('src');
      resolve(value);
    }
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

function fitTitle(ctx, title, width) {
  if (ctx.measureText(title).width <= width) return title;
  const letters = Array.from(title);
  while (letters.length && ctx.measureText(letters.join('') + '…').width > width) letters.pop();
  return letters.join('') + '…';
}

function gradient(ctx, x, y, width, height, start, end) {
  const fill = ctx.createLinearGradient(x, y, x + width, y + height);
  fill.addColorStop(0, start);
  fill.addColorStop(1, end);
  return fill;
}

function drawExportBackground(ctx, width, height) {
  ctx.fillStyle = gradient(ctx,0,0,width,height,'#292236','#100e17');
  ctx.fillRect(0,0,width,height);

  ctx.save();
  ctx.strokeStyle = '#bf9feb0a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = -height; x < width; x += 13) {
    ctx.moveTo(x,height);
    ctx.lineTo(x+height,0);
  }
  ctx.stroke();

  const edgeBlocks = [
    [8,222,222,76], [width-22,13,246,96],
    [width+3,height-65,330,116], [-16,height-56,255,85],
    [width*.43,height+24,250,100],
  ];
  for (const [x,y,blockWidth,blockHeight] of edgeBlocks) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-Math.PI/4);
    ctx.fillStyle = gradient(ctx,-blockWidth/2,-blockHeight/2,blockWidth,blockHeight,'#674b8799','#39294428');
    ctx.fillRect(-blockWidth/2,-blockHeight/2,blockWidth,blockHeight);
    ctx.strokeStyle = '#b395d341';
    ctx.lineWidth = 1;
    ctx.strokeRect(-blockWidth/2,-blockHeight/2,blockWidth,blockHeight);
    ctx.restore();
  }

  ctx.lineWidth = 1;
  ctx.strokeStyle = '#b69aca3f';
  for (const [x,y,direction] of [[width-282,38,1],[184,height-112,1],[width-112,height-117,-1]]) {
    for (let i = 0; i < 4; i++) {
      const size = 23 + i*4;
      ctx.strokeRect(x+i*24*direction,y+i*18,size,size);
    }
  }
  for (const [x,y,size] of [[width-113,103,33],[width-337,121,15],[355,height-42,22],[width-431,height-41,17]]) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.PI/4);
    ctx.fillStyle = gradient(ctx,-size/2,-size/2,size,size,'#a687cb84','#52356125');
    ctx.fillRect(-size/2,-size/2,size,size);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.lineTo(813,0);
  ctx.lineTo(636,158);
  ctx.lineTo(0,158);
  ctx.closePath();
  ctx.clip();
  const band = ctx.createLinearGradient(0,0,810,145);
  band.addColorStop(0,'#83eacf');
  band.addColorStop(.48,'#b4e8f5');
  band.addColorStop(1,'#b8a2e6');
  ctx.fillStyle = band;
  ctx.fillRect(0,0,820,160);
  ctx.strokeStyle = '#ffffff68';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(365+i*18,-35);
    ctx.bezierCurveTo(529+i*18,179,679+i*18,155,755+i*18,-49);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayerPanel(ctx, profile, avatar) {
  const x = margin, y = 22, width = 490, height = 126;
  const portrait = 98, portraitX = x + width - portrait - 5;
  const textX = x + 14, textWidth = portraitX - textX - 12;

  ctx.fillStyle = gradient(ctx,x,y,width,height,'#ffffff','#e3ecea');
  ctx.fillRect(x,y,width,height);
  ctx.strokeStyle = '#becdc8';
  ctx.strokeRect(x+.5,y+.5,width-1,height-1);

  ctx.fillStyle = gradient(ctx,x,y,width,24,'#ffed9c','#e8bd63');
  ctx.fillRect(x+5,y+5,width-10,22);
  if (profile.title) {
    ctx.fillStyle = '#443019';
    ctx.font = `700 15px ${cardFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(fitTitle(ctx,profile.title,width-28),x+width/2,y+7);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = gradient(ctx,portraitX,y+30,portrait,portrait,'#dcfff2','#d5dfec');
  ctx.fillRect(portraitX,y+30,portrait,height-35);
  if (avatar) {
    const side = Math.min(avatar.naturalWidth,avatar.naturalHeight);
    const box = height-35;
    ctx.drawImage(avatar,(avatar.naturalWidth-side)/2,(avatar.naturalHeight-side)/2,side,side,
      portraitX+(portrait-box)/2,y+30,box,box);
  }

  let nameX = textX;
  if (profile.level != null) {
    const level = `Lv.${profile.level}`;
    ctx.font = `700 19px ${cardFont}`;
    ctx.fillStyle = '#37515a';
    ctx.fillText(level,textX,y+46);
    nameX += ctx.measureText(level).width + 13;
  }
  ctx.font = `700 26px ${cardFont}`;
  ctx.fillStyle = '#17212a';
  ctx.fillText(fitTitle(ctx,profile.name,textWidth-(nameX-textX)),nameX,y+39);

  ctx.fillStyle = '#c9d6d4';
  ctx.fillRect(textX,y+74,textWidth,1);
  if (profile.rating != null) {
    ctx.font = `800 13px ${cardFont}`;
    ctx.fillStyle = '#38626c';
    ctx.fillText(profile.ratingLabel,textX,y+88);
    const valueX = textX + ctx.measureText(profile.ratingLabel).width + 10;
    ctx.font = `800 26px ${cardFont}`;
    ctx.fillStyle = '#08746a';
    ctx.fillText(profile.rating.toFixed(2),valueX,y+83);
  }
}

function stripe(ctx, x, y, offset, height, width) {
  ctx.beginPath();
  ctx.moveTo(x + offset, y);
  ctx.lineTo(x + offset + width, y);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x, y + height);
  ctx.closePath();
  ctx.fill();
}

function drawBadge(ctx, badge, x, y, width) {
  const height = 16;
  ctx.fillStyle = gradient(ctx,x,y,width,0,badge.start,badge.end);
  ctx.fillRect(x,y,width,height);
  ctx.fillStyle = '#ffffff88';
  stripe(ctx,x+width*.12,y,10,height,6);
  stripe(ctx,x+width*.73,y,10,height,6);
  ctx.strokeStyle = badge.border;
  ctx.strokeRect(x+.5,y+.5,width-1,height-1);
  ctx.textAlign = 'center';
  ctx.fillStyle = badge.ink;
  ctx.font = `800 11px ${cardFont}`;
  ctx.fillText(badge.label,x+width/2,y+2,width-4);
  ctx.textAlign = 'left';
}

function drawCard(ctx, card, jacket, x, y) {
  const bodyHeight = cardHeight - footerHeight;
  const textX = x + coverSize + 15;
  const textWidth = x + cellWidth - 8 - textX;
  const right = textX + textWidth;
  ctx.fillStyle = gradient(ctx,x,y,cellWidth,bodyHeight,card.shade,card.tone);
  ctx.fillRect(x,y,cellWidth,bodyHeight);
  ctx.fillStyle = '#ffffff28';
  stripe(ctx,x+cellWidth*.54,y,48,bodyHeight,17);
  stripe(ctx,x+cellWidth*.67,y,48,bodyHeight,10);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x,y+bodyHeight,cellWidth,footerHeight);
  ctx.fillRect(x+7,y+20,coverSize+2,coverSize+2);
  if (jacket) {
    const side = Math.min(jacket.naturalWidth,jacket.naturalHeight);
    ctx.drawImage(jacket,(jacket.naturalWidth-side)/2,(jacket.naturalHeight-side)/2,side,side,x+8,y+21,coverSize,coverSize);
  } else {
    ctx.fillStyle = card.shade;
    ctx.fillRect(x+8,y+21,coverSize,coverSize);
    ctx.fillStyle = '#fff';
    ctx.font = `12px ${cardFont}`;
    ctx.fillText('曲绘不可用',x+17,y+55,coverSize-16);
  }

  ctx.fillStyle = '#fff';
  ctx.font = `700 12px ${cardFont}`;
  ctx.textAlign = 'right';
  if (card.position) ctx.fillText(card.position,right,y+5);
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${cardFont}`;
  ctx.fillText(fitTitle(ctx,card.title,textWidth),textX,y+20);
  ctx.font = `800 29px ${cardFont}`;
  ctx.fillText(card.score,textX,y+38,textWidth);
  ctx.font = `700 12px ${cardFont}`;
  ctx.fillText(card.difficulty,textX,y+73);
  ctx.textAlign = 'right';
  if (card.rating) ctx.fillText(card.rating,right,y+73);
  ctx.textAlign = 'left';

  const badgeGap = 6;
  const badgeWidth = (textWidth - badgeGap) / 2;
  if (card.status) drawBadge(ctx,card.status,textX,y+bodyHeight+5,badgeWidth);
  if (card.grade) drawBadge(ctx,card.grade,textX+badgeWidth+badgeGap,y+bodyHeight+5,badgeWidth);
}

export function downloadBestImage(result, player) {
  const groups = [
    ['B30', result.b30, 30, result.b30Average],
    ['N20', result.n20, 20, result.n20Average],
  ].map(([label, entries, limit, average]) => ({
    label,
    caption: `${entries.length}/${limit}  ·  AVG ${average.toFixed(2)}`,
    entries: entries.map((entry, index) => ({
      chart: entry.chart,
      card: presentBestCard(entry, index + 1),
    })),
  }));
  return renderChartImage(player, '', groups);
}

export function downloadLibraryImage(entries, player, page) {
  return renderChartImage(player, `第 ${page} 页`, [
    {label:'曲库', caption:`${entries.length} 张谱面`, entries},
  ]);
}

async function renderChartImage(player, heading, groups) {
  const avatar = loadImage(player.avatar || DEFAULT_AVATAR).then(image =>
    image || (player.avatar && player.avatar !== DEFAULT_AVATAR ? loadImage(DEFAULT_AVATAR) : null));
  const jackets = new Map();
  for (const {chart} of groups.flatMap(({entries}) => entries)) {
    const key=chart?.songId;
    if (key && !jackets.has(key)) jackets.set(key,loadJacket(chart));
  }

  const canvas = document.createElement('canvas');
  canvas.width = margin * 2 + columns * cellWidth + (columns - 1) * gap;
  const rows = groups.reduce((sum, {entries}) => sum + Math.ceil(entries.length / columns), 0);
  const headerHeight = 170;
  canvas.height = headerHeight + margin + groups.length * headingHeight + rows * rowHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法生成图片');
  drawExportBackground(ctx,canvas.width,canvas.height);
  ctx.textBaseline = 'top';
  drawPlayerPanel(ctx,player,await avatar);
  if (heading) {
    ctx.font = `700 20px ${cardFont}`;
    ctx.fillStyle = '#eee8f9';
    ctx.textAlign = 'right';
    ctx.fillText(heading,canvas.width-margin,70);
    ctx.textAlign = 'left';
  }

  let top = headerHeight + 16;
  let missingJackets = 0;
  for (const {label, caption, entries} of groups) {
    const barWidth = 310;
    const barX = (canvas.width - barWidth) / 2;
    ctx.fillStyle = gradient(ctx,barX,top,barWidth,0,'#066084','#123951');
    ctx.fillRect(barX,top,barWidth,34);
    ctx.fillStyle = '#56bfdc';
    ctx.fillRect(barX,top+32,barWidth,2);
    ctx.fillStyle = '#fff';
    ctx.font = `700 18px ${cardFont}`;
    ctx.fillText(label,barX+18,top+7);
    ctx.font = `700 14px ${cardFont}`;
    ctx.textAlign = 'right';
    ctx.fillText(caption,barX+barWidth-18,top+9);
    ctx.textAlign = 'left';
    top += headingHeight;

    for (const [rank, {card, chart}] of entries.entries()) {
      const x = margin + (rank % columns) * (cellWidth + gap);
      const y = top + Math.floor(rank / columns) * rowHeight;
      const jacket = await jackets.get(chart?.songId);
      if (!jacket) missingJackets++;
      drawCard(ctx,card,jacket,x,y);
    }

    top += Math.ceil(entries.length / columns) * rowHeight;
  }

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('无法生成图片');
  return { url: URL.createObjectURL(blob), missingJackets };
}
