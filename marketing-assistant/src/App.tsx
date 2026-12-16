import { Loader2 } from 'lucide-react'
import { BottomNav, CampaignAlerts, Toasts } from './components/Shell'
import { ConfirmHost } from './components/ui'
import { useRoute } from './lib/router'
import { StoreProvider, useStore } from './lib/store'
import CampaignRunner from './pages/CampaignRunner'
import Campaigns from './pages/Campaigns'
import CampaignWizard from './pages/CampaignWizard'
import Dashboard from './pages/Dashboard'
import Groups from './pages/Groups'
import HistoryPage from './pages/History'
import PostEditor from './pages/PostEditor'
import Posts from './pages/Posts'
import SettingsPage from './pages/Settings'

function Routes() {
  const { ready } = useStore()
  const { parts } = useRoute()
  const [section = '', id, sub] = parts

  if (!ready) {
    return (
      <div className="flex h-dvh items-center justify-center text-brand-600">
        <Loader2 className="animate-spin" size={32} />
      </div>
    )
  }

  let page
  switch (section) {
    case 'groups':
      page = <Groups />
      break
    case 'post':
      page = id ? <PostEditor key={id} id={id} /> : <Posts />
      break
    case 'campaigns':
      if (id === 'new') page = <CampaignWizard key="new" />
      else if (id && sub === 'edit') page = <CampaignWizard key={id} id={id} />
      else if (id) page = <CampaignRunner key={id} id={id} />
      else page = <Campaigns />
      break
    case 'history':
      page = <HistoryPage />
      break
    case 'settings':
      page = <SettingsPage />
      break
    default:
      page = <Dashboard />
  }

  // The wizard and the post editor have their own sticky action bars.
  const fullScreen = (section === 'campaigns' && id === 'new') || sub === 'edit' || (section === 'post' && !!id)
  return (
    <>
      {page}
      {!fullScreen && <BottomNav active={section} />}
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Routes />
      <Toasts />
      <ConfirmHost />
      <CampaignAlerts />
    </StoreProvider>
  )
}
