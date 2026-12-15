import{u as y,r as m,j as e,a as w,aa as k,z as f}from"./index-B2wxjNZA.js";import{C as x,a as h,b as o,c as j}from"./card-Uq7MeXnJ.js";import{B as b}from"./badge-BJtPKy-_.js";import{L as v}from"./label-2h617lNK.js";import{T as I}from"./textarea-2BuY6TUO.js";import{S as P,a as T,b as B,c as z,d as A}from"./select-BE7TCsL9.js";import{P as p}from"./content-BzF6X4jI.js";import{Z as E}from"./zap-ChhPQ7ax.js";import{C as H}from"./copy-B4GafjZc.js";import"./index-BVu02AUp.js";import"./index-Dm13g2ad.js";import"./chevron-up-CacvzC8G.js";function K(){const{data:i}=y(),[u,C]=m.useState(p[0].id),[N,$]=m.useState(""),[c,g]=m.useState(""),l=p.find(s=>s.id===u),S=()=>{const s=i.students.find(a=>a.id===N);if(!s)return alert("请先选择学生");const t=i.grades.filter(a=>a.studentId===s.id&&a.exam.includes("期末")),n=t.length?Math.round(t.reduce((a,r)=>a+r.score,0)/t.length):null,d=i.grades.find(a=>a.studentId===s.id&&a.exam.includes("技能"));g(`${s.name} 升学/就业个性化规划方案
选定路径：${l.name}
${"─".repeat(36)}
一、学生现状
期末已录成绩平均分：${n??"暂无"} 分
技能鉴定成绩：${d?`${d.score} 分（${d.subject}）`:"暂无"}

二、路径适配分析
适合人群：${l.suitable}
`+(n!==null?`结合该生成绩水平，${n>=80?"基础扎实，可冲刺更高层次目标院校":n>=65?"基础中等，需针对性补强文化课":"建议与任课老师商量分阶段学习目标"}。

`:`
`)+`三、关键时间节点
${l.timeline.map((a,r)=>`${r+1}. ${a}`).join(`
`)}

四、班主任建议
${l.tips.map((a,r)=>`${r+1}. ${a}`).join(`
`)}

五、本学期行动清单
1. 与家长沟通确定路径意向
2. 制定月度学习目标并检查
3. 每月一次升学主题谈心谈话`)};return e.jsxs("div",{className:"space-y-4",children:[e.jsxs("div",{children:[e.jsx("h1",{className:"text-2xl font-bold text-slate-800",children:"升学与成长指导"}),e.jsx("p",{className:"text-sm text-slate-500 mt-1",children:"升学、专业与实践探索。具体条件和日期请核对当地当年正式通知。"})]}),e.jsx("div",{className:"grid lg:grid-cols-3 gap-3",children:p.map(s=>e.jsxs(x,{onClick:()=>C(s.id),className:w("cursor-pointer transition-all",u===s.id?"ring-2 ring-amber-400 border-amber-300":"hover:shadow-md"),children:[e.jsx(h,{className:"pb-2",children:e.jsxs(o,{className:"text-base flex items-center gap-2",children:[e.jsx(k,{className:"h-4 w-4 text-amber-500"}),s.name]})}),e.jsx(j,{children:e.jsxs("p",{className:"text-xs text-slate-500",children:["适合：",s.suitable]})})]},s.id))}),e.jsxs(x,{children:[e.jsx(h,{className:"pb-2",children:e.jsxs(o,{className:"text-base",children:[l.name," · 规划参考"]})}),e.jsxs(j,{className:"grid md:grid-cols-3 gap-6 text-sm",children:[e.jsxs("div",{children:[e.jsx("h3",{className:"font-medium text-slate-700 mb-2",children:"待核对事项"}),e.jsx("ul",{className:"space-y-2 text-slate-600",children:l.policy.map((s,t)=>e.jsxs("li",{className:"flex gap-2",children:[e.jsx("span",{className:"text-amber-500 shrink-0",children:"•"}),s]},t))})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"font-medium text-slate-700 mb-2",children:"时间线"}),e.jsx("ul",{className:"space-y-2 text-slate-600",children:l.timeline.map((s,t)=>e.jsxs("li",{className:"flex gap-2",children:[e.jsx(b,{variant:"outline",className:"shrink-0 h-5",children:t+1}),s]},t))})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"font-medium text-slate-700 mb-2",children:"班主任提示"}),e.jsx("ul",{className:"space-y-2 text-slate-600",children:l.tips.map((s,t)=>e.jsxs("li",{className:"flex gap-2",children:[e.jsx("span",{className:"text-emerald-500 shrink-0",children:"✓"}),s]},t))})]})]})]}),e.jsxs(x,{children:[e.jsx(h,{className:"pb-2",children:e.jsx(o,{className:"text-base",children:"生成学生个性化规划方案"})}),e.jsxs(j,{className:"space-y-4",children:[e.jsxs("div",{className:"flex gap-3 items-end flex-wrap",children:[e.jsxs("div",{className:"space-y-1.5",children:[e.jsx(v,{className:"text-xs text-slate-500",children:"学生"}),e.jsxs(P,{value:N,onValueChange:$,children:[e.jsx(T,{className:"w-48",children:e.jsx(B,{placeholder:"选择学生"})}),e.jsx(z,{children:i.students.map(s=>e.jsx(A,{value:s.id,children:s.name},s.id))})]})]}),e.jsxs("div",{className:"space-y-1.5",children:[e.jsx(v,{className:"text-xs text-slate-500",children:"路径（当前选中）"}),e.jsx("div",{className:"h-9 flex items-center",children:e.jsx(b,{children:l.name})})]}),e.jsxs(f,{onClick:S,className:"bg-emerald-600 hover:bg-emerald-700",children:[e.jsx(E,{className:"h-4 w-4 mr-1"}),"生成方案"]})]}),c&&e.jsxs(e.Fragment,{children:[e.jsx(I,{rows:18,value:c,onChange:s=>g(s.target.value),className:"text-sm leading-relaxed"}),e.jsxs(f,{variant:"outline",size:"sm",onClick:()=>{navigator.clipboard.writeText(c),alert("已复制")},children:[e.jsx(H,{className:"h-4 w-4 mr-1"}),"复制方案"]})]})]})]})]})}export{K as default};
