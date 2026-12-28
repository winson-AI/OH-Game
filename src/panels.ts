import { heroReport, mountSavedReport } from './heroReport.ts'
import { heroes } from './game/heroes.ts'
import { itemsFor, passives, recommendedItem, skillCooldown, skillRank } from './game/progression.ts'
import type { Unit } from './game/types.ts'
import { itemIcon } from './itemIcons.ts'
import { canCraft, freeComponents, recipes, recommendedCraft } from './game/loadout.ts'
import { overlay, clock, keys, portrait, sound, matches, observations } from './common.ts'
import { icon } from './icons.ts'
import { skillIcon } from './skillIcons.ts'
import { roleNames, type Mode } from './game/map.ts'

let onDismiss: (()=>void) | undefined
export function closePanel() {
  overlay.close()
  overlay.replaceChildren()
  onDismiss = undefined
}
function dismiss() {
  if (!onDismiss) return
  const callback = onDismiss
  closePanel()
  callback()
}
overlay.oncancel = e => {e.preventDefault();dismiss()}
overlay.addEventListener('click', e => {
  const r = overlay.getBoundingClientRect()
  if ((e.target as Element).closest('.close') || (e.target === overlay &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) dismiss()
})

export function panel(title:string, html:string, variant:string, back?:()=>void) {
  onDismiss = back
  overlay.className = variant
  overlay.innerHTML = `<div class="panel-inner">
    ${back ? `<button class="icon-button close" aria-label="关闭">${icon('close',25)}</button>` : ''}
    <h2 id="modal-title">${title}</h2>${html}
  </div>`
  if (!overlay.open) overlay.showModal()
  overlay.scrollTop = 0
}

const rules = `<div class="rule-grid">
  <section>${icon('castle',30)}<div><h3>先拆塔，再破水晶</h3><p>3V3、5V5 和 10V10 从左下向右上推进。沿同一路依次拆掉外塔、二塔和高地塔，才能攻击水晶。1V1 向右推，只需拆一塔。摧毁敌方水晶获胜。</p></div></section>
  <section>${icon('shield',30)}<div><h3>让小兵先进入塔下</h3><p>每 13 秒出一波兵。没有己方小兵在敌方建筑射程内时，建筑减伤 65%。用技能清兵，等小兵进塔后按「点塔」。</p></div></section>
  <section>${icon('gold',30)}<div><h3>补刀发育，购买装备</h3><p>靠近兵线可获得收益，最后一击有额外奖励。点金币栏查看推荐出装。同一装备可叠加，每层 100 金。团队战在 4 级、7 级自动提升技能，冷却分别缩短 8%、16%。</p></div></section>
  <section>${icon('crystal',30)}<div><h3>安全回城</h3><p>按 F 或点回城，原地引导 4 秒后返回出生点，在水晶附近恢复生命。移动、普攻、施法或受到攻击都会打断回城。先退到安全处再引导。</p></div></section>
  <section>${icon('map',30)}<div><h3>共享视野</h3><p>团队战中，己方英雄、小兵和建筑共同驱散迷雾。小地图上空心方块是受保护的塔，空心野怪标记表示尚需侦察。用摇杆前往探查，电脑上也可用鼠标点击营地。</p></div></section>
  <section>${icon('target',30)}<div><h3>草丛伏击</h3><p>英雄入草后隐蔽。敌方英雄进入同一片草丛、你进入敌塔或水晶射程时会被发现。在草里普攻或施法会暴露 1.8 秒。留意敌人可能藏身的地方。</p></div></section>
</div>`
const jungle = `<div class="rule-grid">
  <section>${icon('map',30)}<div><h3>三路分工</h3><p>3V3 每路一人，中路清线后可游走打野。5V5 增加专职打野和下路辅助。10V10 每个位置两人，两名打野分头开野，辅助分别照看上下路。</p></div></section>
  <section>${icon('target',30)}<div><h3>调动队友</h3><p>小地图可查看队友和兵线位置。点「集合」再选地点，附近最多两名队友会前来支援，持续 12 秒。队友残血或基地遇袭时会优先撤退或回防。</p></div></section>
  <section>${icon('bolt',30)}<div><h3>霜麒麟与炎麒麟</h3><p>上方蓝 BUFF 缩短 15% 技能冷却。下方红 BUFF 对非建筑目标普攻增伤 15%，减速 1 秒。增益持续 35 秒，阵亡时失效。每只奖励 55 金、14 经验，回复 12% 生命，25 秒重生。</p></div></section>
  <section>${icon('crystal',30)}<div><h3>赤金龙 · 金色菱形</h3><p>上河道。击杀获得 100 金、25 经验，个人伤害提高 20%，持续 35 秒，阵亡时失效。45 秒后重生。野怪离营太远会返回并恢复生命。</p></div></section>
  <section>${icon('swords',30)}<div><h3>玄渊龙王 · 紫色菱形</h3><p>下河道的首领有 2900 生命。击杀获得 120 金、35 经验，全队英雄伤害提高 12%，持续 40 秒，阵亡后保留。60 秒后重生。建议集合队友，用伏魔收尾。</p></div></section>
  <section>${icon('shield',30)}<div><h3>战前备战</h3><p>选人页点「备战」，选择召唤师技能和三枚铭文。打野可带伏魔争夺首领，辅助可带回春治疗队友。配置按英雄和分路保存在本机。</p></div></section>
</div>`
const controls = [
  ['移动','W A S D','触屏轻推左侧摇杆走位，松手即停。点战场或小地图不会移动英雄。电脑可用方向键或鼠标点地寻路，按住右键拖动可改道。'],
  ['攻击','J','按住持续攻击，优先命中射程内可见的敌方英雄，其次是小兵或野怪。可边走边打。摇杆拖出圆盘后，小幅回拉即可反向，松手或回中心停下。'],
  ['点塔','K','按住只打射程内可攻击的防御塔或已解锁的水晶。「攻击」和「点塔」共用普攻冷却，蓝色圈消退后再次出手。两者都不自动追击。'],
  ['追击与推进','空格','电脑可用鼠标点击目标或按空格追击。远离战场时，按空格沿分路或向野区推进。'],
  ['释放技能','Q E R','鼠标指向目标，按住技能键预览，松开释放。预览时按 Esc 或右键点战场可取消。'],
  ['触屏施法','双指','一指推摇杆，另一指点技能自动瞄准，或按住技能拖动瞄准。松开释放，拖到红色取消区松开可取消。'],
  ['回城','F','原地引导 4 秒返回出生点，移动、攻击、施法或受击会打断。'],
  ['召唤师技能','T','团队战在备战中选择闪跃、回春、伏魔或净心。按住 T 或拖动图标瞄准，松开施放。'],
  ['购买装备','B','按数字键或小键盘 1 至 6 快购，1V1 仅开放前三件。团队战可在「装备合成」中购买两件材料，再花 50 金合成。'],
  ['集合信号','G','团队战中指向战场按 G，或右键点击小地图。触屏可先点「集合」再指定位置。'],
  ['对战数据','Tab','点比分或按 Tab 打开战况，选择英雄查看击杀、阵亡、助攻、金币、伤害和防御。对局结束后可在战绩回看。'],
  ['全 AI 观战','C','选好人数后点「观战」，四种规模都可用。点头像或英雄跟随，拖动画面、按方向键或点小地图自由观察。按 C 切换自动导播，可在底部调节倍速。观众看全图，团队战 AI 仍只共享队内视野。'],
  ['自定义阵容','观战','为双方选择英雄、分路、AI 难度与战术。队内重复选择会互换。1V1 固定中路，可选均衡、推塔、追击或跟兵。团队战将追击、跟兵换成控野、抱团。'],
  ['单路观战','1V1','只有己方塔仍在，拆塔后才有强化兵线。90 秒后小兵逐渐提速，150 秒后复活时间逐步延长，最长 30 秒。亲自上场时维持普通规则。'],
  ['实时数据','I','参战按 I 或点「战绩」，观战点「实时数据」里的英雄。伤害按实际扣血计算，累计金币含已花金币。击杀前 8 秒内，伤害目标、有效治疗击杀者或为其吸收伤害的队友各记一次助攻。'],
  ['击杀播报','Tab','观战时屏幕上方会播报首杀和连杀。按 Tab 暂停并展开「击杀记录」或双方数据明细，结算页也可查看。'],
  ['暂停对战','Esc','可查阅攻略、继续对战或返回选人界面。'],
]
function profile(i:number) {
  const hero = heroes[i]
  return `<div class="guide-hero"><div class="guide-face">${portrait(i)}</div>
    <div><h3>${hero.name} · ${hero.role}</h3><p>${hero.intro}</p></div></div>
    <div class="ratings">${['输出','生存','机动','难度'].map((s,j) =>
      `<span>${s}<b>${'◆'.repeat(hero.ratings[j])}<i>${'◆'.repeat(5-hero.ratings[j])}</i></b></span>`).join('')}</div>
    ${passiveDetail(i)}
    <div class="guide-skills">${hero.skills.map((s,j) =>
      `<section><span>${skillIcon(i,j)}</span><div><h3>${keys[j]} · ${s.name} <small>冷却 ${s.cd} 秒</small></h3><p>${s.desc}</p></div></section>`).join('')}</div>
    <div class="combo"><h3>推荐连招　${hero.combo}</h3><p>${hero.tactics}</p></div>`
}
export function guide(hero:number, back:()=>void, page=0) {
  const labels = ['推塔要领', heroes[hero].name + '攻略', '操作说明', '分路野区']
  const content = [rules, profile(hero), `<div class="control-list">${controls.map(([label, key, desc]) =>
    `<section><h3>${label}</h3><kbd>${key}</kbd><p>${desc}</p></section>`).join('')}</div>`,jungle]
  panel('游戏攻略', `<nav class="panel-tabs">${labels.map((label,i)=>
    `<button aria-pressed="${i===page}">${label}</button>`).join('')}</nav>
    <div class="panel-body">${content[page]}</div>`, 'wide guide', back)
  overlay.querySelectorAll<HTMLButtonElement>('.panel-tabs button').forEach((b,i) => {
    b.onclick = () => { sound('click'); guide(hero,back,i) }
  })
}
export function records(watching=(observations[0]?.date??0)>(matches[0]?.date??0)) {
  const list=watching?observations:matches
  const wins=list.filter(r=>r.won).length
  const tabs=observations.length?`<nav class="panel-tabs">
    <button data-history="play" aria-pressed="${!watching}">个人战绩</button>
    <button data-history="watch" aria-pressed="${watching}">观战记录</button>
  </nav>`:''
  const totals=watching?`最近 ${list.length} 场全 AI 对战　 ·　 蓝方 ${wins} 胜　 红方 ${list.length-wins} 胜`:
    `最近 ${list.length} 场　 ·　 ${wins} 胜　 ${list.length-wins} 负　 ·　 胜率 ${Math.round(wins/(list.length||1)*100)}%`
  const entries=list.map((r,index)=>{
    const outcome=watching?(r.won?'蓝方胜':'红方胜'):(r.won?'胜利':'战败')
    const size=r.mode==='duel' || r.size===1 ? 1 : r.size===3 || r.size===10 ? r.size : 5
    const mode=`${size}V${size}`
    const role=r.role && Object.hasOwn(roleNames,r.role)?roleNames[r.role]:''
    const hero=watching?`${mode} 观战<small>蓝方 · ${heroes[r.hero].name}</small>`:
      heroes[r.hero].name+(r.mode==='team'?`<small>${mode} · ${role}</small>`:`<small>1V1 · 对战 ${heroes[r.enemy].name}</small>`)
    const stats=watching?`${r.scores!.join(' ∶ ')}<small>蓝红击杀</small>`:
      `${r.kills} 击杀 · ${r.deaths} 阵亡${r.assists===undefined?'':' · '+r.assists+' 助攻'}<small>补刀 ${r.cs}</small>`
    return `<section class="match">
      <div class="guide-face">${portrait(r.hero)}</div>
      <h3 class="${r.won?'win':'loss'}">${outcome}</h3>
      <div>${hero}</div><div>${stats}</div>
      <div>${clock(r.time)}<small>${new Date(r.date).toLocaleDateString()}</small></div></section>
      ${r.summaries?`<details class="saved-report" data-match="${index}"><summary>查看本局英雄数据</summary></details>`:''}`
  }).join('')
  const content=list.length?`<div class="totals">${totals}</div><div class="records">${entries}</div>`:
    `<div class="empty">${icon('history',58)}<h3>尚无对战记录</h3><p>完成一场对战后，这里会显示你的战绩。</p></div>`
  panel('对战记录', tabs+content,'wide records-panel',()=>{})
  for(const detail of overlay.querySelectorAll<HTMLDetailsElement>('.saved-report')) {
    detail.ontoggle=()=>{
      const data=list[Number(detail.dataset.match)]?.summaries
      if(!detail.open||!data||detail.querySelector('.hero-report')) return
      detail.insertAdjacentHTML('beforeend',heroReport())
      mountSavedReport(detail,data,watching)
    }
  }
  overlay.querySelectorAll<HTMLButtonElement>('[data-history]').forEach(b=>{
    b.onclick=()=>records(b.dataset.history==='watch')
  })
}

function passiveDetail(hero:number) {
  const passive=passives[hero]
  return `<p class="passive"><b>团队战被动 · ${passive.name}</b>${passive.desc}</p>`
}

function forging(p:Unit) {
  const items=itemsFor('team')
  return `<div class="forge">${recipes.map((recipe,i)=>{
    const owned=p.crafted?.[i]
    const ready=canCraft(p,i)
    const parts=recipe.ingredients.map(n=>{
      const enough=owned || freeComponents(p,n)>0
      return `<button data-buy="${n}" class="${enough?'supplied':''}" ${enough||p.gold<items[n].cost?'disabled':''}>
        ${itemIcon(n)}<span>${items[n].name}<small>${owned?'已使用':enough?'已备齐':'购买 '+items[n].cost+' 金'}</small></span></button>`
    })
    return `<section class="${ready?'ready':owned?'owned':''}">
      <div class="product">${itemIcon(i+6)}<div><h3>${recipe.name}</h3><p>${recipe.desc}</p></div></div>
      <div class="materials">${parts.join('<span>+</span>')}${icon('right',14)}
        <button data-craft="${i}" ${ready?'':'disabled'}>${owned?'已合成':`合成<small>${recipe.cost} 金</small>`}</button>
      </div></section>`
  }).join('')}</div><p class="forge-note">点材料补购。合成后保留基础属性，材料不能复用，每种成装限一件。</p>`
}

export function shopContent(mode:Mode, p:Unit, forge=false) {
  const next=recommendedItem(p)
  const cooldown=Math.round(100*(1-skillCooldown(mode,p,0)/heroes[p.hero].skills[0].cd))
  const tabs=mode==='duel'?'':`<nav class="shop-tabs">
    <button data-shop="items" aria-pressed="${!forge}">基础装备</button>
    <button data-shop="forge" aria-pressed="${forge}">装备合成${recommendedCraft(p)>=0?'<i></i>':''}</button></nav>`
  return `<div class="shop-head">${tabs}<div class="balance">${icon('gold',18)} ${Math.floor(p.gold)} 金币</div></div>
    ${forge?forging(p):`<div class="item-list">${itemsFor(mode).map((item,i) => {
      const tier=p.upgrades[i], max=tier>=item.max
      return `<button data-buy="${i}" class="${i===next?'suggested':''}" ${p.gold<item.cost||max?'disabled':''}>
        <span class="item-art">${itemIcon(i)}<kbd>${i+1}</kbd></span>
        <div><h3>${item.name}<small>${tier} / ${item.max}</small>${i===next?'<em>推荐</em>':''}</h3><p>${item.desc}</p></div>
        <strong>${max?'已满级':item.cost+' 金'}</strong></button>`
    }).join('')}</div>`}
    <div class="loadout"><span>攻击 <b>${p.damage}</b></span><span>生命 <b>${p.maxHp}</b></span>
    ${mode==='team'?`<span>技能 <b>${skillRank(mode,p)} 阶</b></span>`:''}<span>冷却缩减 <b>${cooldown}%</b></span></div>
    ${mode==='team'&&!forge?passiveDetail(p.hero):''}`
}

