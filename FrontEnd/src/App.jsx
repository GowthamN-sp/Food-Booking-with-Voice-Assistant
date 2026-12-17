import { Outlet } from 'react-router-dom'
import { GlobalStateProvider } from './context/GlobalStateContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import MobileTabBar from './components/v2/MobileTabBar'
import VoiceInputProvider from './context/VoiceInputProvider'
import HandsFreeControl from './components/v2/HandsFreeControl'

const App = () => {
  return (
    <GlobalStateProvider>
      <VoiceInputProvider>
        <Navbar />
        <HandsFreeControl />
        <div id="main-content" tabIndex={-1}><Outlet /></div>
        <MobileTabBar />
        <Footer />
      </VoiceInputProvider>
    </GlobalStateProvider>
  )
}

export default App
