import { Route, Routes } from 'react-router-dom'
import { Loader2, WifiOff } from 'lucide-react'
import Explore from './pages/Explore'
import Search from './pages/Search'
import ListingDetail from './pages/ListingDetail'
import Sell from './pages/Sell'
import Chats from './pages/Chats'
import ChatThread from './pages/ChatThread'
import Account from './pages/Account'
import MyListings from './pages/account/MyListings'
import MyOffers from './pages/account/MyOffers'
import Wishlist from './pages/account/Wishlist'
import Verification from './pages/account/Verification'
import BuyerRequests from './pages/account/BuyerRequests'
import Login from './pages/Login'
import { useApp } from './context/AppContext'

function App() {
  const { ready, authChecked, error, currentUser } = useApp()

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-bg text-ink">
      {error ? (
        <ApiErrorScreen message={error} />
      ) : !authChecked ? (
        <LoadingScreen label="Loading DEALEONE…" />
      ) : !currentUser ? (
        <Login />
      ) : !ready ? (
        <LoadingScreen label="Setting things up…" />
      ) : (
        <Routes>
          <Route path="/" element={<Explore />} />
          <Route path="/search" element={<Search />} />
          <Route path="/listing/:id" element={<ListingDetail />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/chats/:id" element={<ChatThread />} />
          <Route path="/account" element={<Account />} />
          <Route path="/account/listings" element={<MyListings />} />
          <Route path="/account/offers" element={<MyOffers />} />
          <Route path="/account/wishlist" element={<Wishlist />} />
          <Route path="/account/verification" element={<Verification />} />
          <Route path="/account/requests" element={<BuyerRequests />} />
        </Routes>
      )}
    </div>
  )
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted">
      <Loader2 size={24} className="animate-spin text-accent" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

function ApiErrorScreen({ message }: { message: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
      <WifiOff size={28} className="text-bad" />
      <p className="text-sm font-medium text-ink">Can't reach the DEALEONE API</p>
      <p className="text-xs text-muted">{message}</p>
      <p className="text-xs text-muted">
        Make sure the API server is running (<code className="text-ink">npm run dev:api</code>)
        and <code className="text-ink">VITE_API_URL</code> points at it, then reload.
      </p>
    </div>
  )
}

export default App
