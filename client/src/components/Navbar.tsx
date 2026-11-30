import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { items } = useCart();
  const count = items.reduce((s, i) => s + i.qty, 0);

  return (
    <nav className="flex items-center justify-between border-b bg-white px-6 py-3">
      <Link to="/" className="text-lg font-semibold">MarketHub</Link>
      <div className="flex items-center gap-4 text-sm">
        <Link to="/cart">Cart ({count})</Link>
        {user?.role === "BUYER" && <Link to="/orders">My orders</Link>}
        {user?.role === "VENDOR" && <Link to="/vendor">Vendor dashboard</Link>}
        {user?.role === "ADMIN" && <Link to="/admin">Admin dashboard</Link>}
        {user ? (
          <>
            <span className="text-gray-500">{user.name} ({user.role})</span>
            <button onClick={logout} className="rounded border px-3 py-1">Logout</button>
          </>
        ) : (
          <Link to="/login" className="rounded bg-blue-600 px-3 py-1 text-white">Login</Link>
        )}
      </div>
    </nav>
  );
}