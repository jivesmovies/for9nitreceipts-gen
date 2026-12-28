import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const NotFound = () => {
  const location = useLocation();
  const { user, isAdmin, isSuperAdmin, loading, authError } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-foreground" role="status">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
        <span className="text-sm text-muted-foreground">Restoring your session…</span>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground">
        <p role="alert" className="text-sm text-muted-foreground">{authError}</p>
        <button type="button" className="rounded-md bg-primary px-4 py-2 text-primary-foreground" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  const returnPath = isAdmin || isSuperAdmin ? "/admin" : user ? "/dashboard" : "/";
  const returnLabel = isAdmin || isSuperAdmin ? "Admin Console" : user ? "Dashboard" : "Home";

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-6 text-foreground">
      <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <Link to="/" className="text-sm font-bold tracking-wide text-primary">for9nit</Link>
        <p className="mt-8 text-sm font-semibold uppercase tracking-widest text-primary">404 · Page not found</p>
        <h1 className="mt-3 text-3xl font-bold">This page doesn’t exist</h1>
        <p className="mt-3 break-all text-sm text-muted-foreground">
          No page was found at <code>{location.pathname}</code>.
        </p>
        <Link
          to={returnPath}
          className="mt-7 inline-flex rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Return to {returnLabel}
        </Link>
      </section>
    </main>
  );
};

export default NotFound;
