import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Placeholder from './components/Placeholder'
import Home from './pages/Home'

const pages = [
  ['shop', 'shop'],
  ['painting/:slug', 'painting'],
  ['cart', 'cart'],
  ['checkout', 'checkout'],
  ['custom-order', 'custom'],
  ['about', 'about'],
  ['contact', 'contact'],
  ['login', 'login'],
  ['register', 'register'],
]

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          {pages.map(([path, key]) => (
            <Route key={path} path={path} element={<Placeholder titleKey={key} />} />
          ))}
          <Route path="*" element={<Placeholder titleKey="notFound" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
