import { useState } from 'react'
import { useGame } from '../store/useGameStore'
import TabBar from '../components/TabBar'
import Feed from '../components/Feed'
import Ledger from '../components/Ledger'
import BettingPanel from '../components/BettingPanel'

export default function GamePage() {
  const { game } = useGame()
  const [activeTab, setActiveTab] = useState('feed')
  const [showCopied, setShowCopied] = useState(false)

  const handleCopyCode = () => {
    const url = window.location.href
    const show = () => { setShowCopied(true); setTimeout(() => setShowCopied(false), 2000) }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(show).catch(() => {
        // fallback for environments where clipboard permission is denied
        const el = document.createElement('textarea')
        el.value = url
        document.body.appendChild(el)
        el.select()
        document.execCommand('copy')
        document.body.removeChild(el)
        show()
      })
    } else {
      show()
    }
  }

  return (
    <div className="screen">
      <div className="card">
        <div className="game-header">
          <span className="game-title">Poker Chips</span>
          <button className="game-code-badge" onClick={handleCopyCode}>
            Code: <span className="code">{game?.gameCode}</span>
          </button>
        </div>

        <TabBar activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'feed' ? <Feed /> : <Ledger />}
      </div>

      <div className="card">
        <BettingPanel />
      </div>

      {showCopied && (
        <div className="copied-toast">Link copied!</div>
      )}
    </div>
  )
}
