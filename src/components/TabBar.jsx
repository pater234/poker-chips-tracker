export default function TabBar({ activeTab, onChange }) {
  return (
    <div className="tab-bar">
      {['feed', 'ledger'].map(tab => (
        <button
          key={tab}
          className={`tab ${activeTab === tab ? 'active' : ''}`}
          onClick={() => onChange(tab)}
        >
          {tab.charAt(0).toUpperCase() + tab.slice(1)}
        </button>
      ))}
    </div>
  )
}
