import './upgrade.css'
import { lazy, Suspense, Component, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router'
import { StoreProvider } from '@/lib/store'
import { isCadreMode } from '@/lib/mode'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import { Toaster } from 'sonner'
const Classroom = lazy(()=>import('@/pages/Classroom'))
const Dashboard = lazy(()=>import('@/pages/Dashboard'))
const Students = lazy(()=>import('@/pages/Students'))
const Attendance = lazy(()=>import('@/pages/Attendance'))
const Leave = lazy(()=>import('@/pages/Leave'))
const Conduct = lazy(()=>import('@/pages/Conduct'))
const Grades = lazy(()=>import('@/pages/Grades'))
const Dorm = lazy(()=>import('@/pages/Dorm'))
const Parents = lazy(()=>import('@/pages/Parents'))
const Talks = lazy(()=>import('@/pages/Talks'))
const Todo = lazy(()=>import('@/pages/Todo'))
const KeyDates = lazy(()=>import('@/pages/KeyDates'))
const Notices = lazy(()=>import('@/pages/Notices'))
const Analytics = lazy(()=>import('@/pages/Analytics'))
const Pathways = lazy(()=>import('@/pages/Pathways'))
const Safety = lazy(()=>import('@/pages/Safety'))
const Review = lazy(()=>import('@/pages/Review'))
const Settings = lazy(()=>import('@/pages/Settings'))
const Reports = lazy(()=>import('@/pages/Reports'))
const Comments = lazy(()=>import('@/pages/Comments'))
const Seats = lazy(()=>import('@/pages/Seats'))
const Homework = lazy(()=>import('@/pages/Homework'))
const Docs = lazy(()=>import('@/pages/Docs'))
class PageError extends Component<{children:ReactNode}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed ? <div className="boot"><h1>此页面暂时无法显示</h1><p>可刷新重试，或返回工作台继续使用其他功能。</p><button onClick={()=>location.reload()}>刷新页面</button><a href="/">返回工作台</a></div> : this.props.children}
}
export default function App(){
  return <PageError><StoreProvider>
    <Suspense fallback={<div className="boot">正在加载…</div>}>
      <Routes><Route element={<Layout/>}>
        {isCadreMode()?<Route path="*" element={<Classroom/>}/>:<>
          <Route index element={<Home/>}/>
          <Route path="/classroom" element={<Classroom/>}/>
          <Route path="/dashboard" element={<Dashboard/>}/>
          <Route path="/students" element={<Students/>}/>
          <Route path="/attendance" element={<Attendance/>}/>
          <Route path="/leave" element={<Leave/>}/>
          <Route path="/conduct" element={<Conduct/>}/>
          <Route path="/grades" element={<Grades/>}/>
          <Route path="/dorm" element={<Dorm/>}/>
          <Route path="/parents" element={<Parents/>}/>
          <Route path="/talks" element={<Talks/>}/>
          <Route path="/todo" element={<Todo/>}/>
          <Route path="/keydates" element={<KeyDates/>}/>
          <Route path="/notices" element={<Notices/>}/>
          <Route path="/analytics" element={<Analytics/>}/>
          <Route path="/pathways" element={<Pathways/>}/>
          <Route path="/safety" element={<Safety/>}/>
          <Route path="/review" element={<Review/>}/>
          <Route path="/settings" element={<Settings/>}/>
          <Route path="/reports" element={<Reports/>}/>
          <Route path="/comments" element={<Comments/>}/>
          <Route path="/seats" element={<Seats/>}/>
          <Route path="/homework" element={<Homework/>}/>
          <Route path="/docs" element={<Docs/>}/>
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </>}
      </Route></Routes>
    </Suspense>
    <Toaster position="bottom-center" richColors closeButton/>
  </StoreProvider></PageError>
}
