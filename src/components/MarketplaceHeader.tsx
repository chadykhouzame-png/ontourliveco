import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Music2, Building2, Menu } from "lucide-react";
import { BrandLockup } from "@/components/BrandLockup";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";

type Props = { onJoin?: () => void };

export default function MarketplaceHeader({ onJoin }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountAction, setAccountAction] = useState<"join" | "login" | null>(null);
  // Both the holding page and the full-site home share these section ids.
  const links = [
    { label: 'What’s on', to: '/gigs' },
    { label: "How it works", to: "#how-it-works" },
    { label: "Inside the app", to: "#app-preview" },
    { label: "What's ready", to: "#whats-ready" },
    { label: "FAQ", to: "#faq" },
  ];
  const join = () => { setMenuOpen(false); if (onJoin) onJoin(); else setAccountAction("join"); };
  return <>
    <header className={`market-header ${onJoin ? "market-header-prelaunch" : ""}`}><div className="market-header-inner">
      <BrandLockup size="md" lazy={false} />
      <nav className={`market-desktop-nav ${onJoin ? "sr-only" : ""}`} aria-label="Main navigation">{links.map(({ label, to }) => to.startsWith("#") ? <a key={label} href={to}>{label}</a> : <Link key={label} to={to}>{label}</Link>)}</nav>
      <div className="market-header-actions"><ThemeToggle /><button className="market-login" onClick={() => setAccountAction("login")}>Log in</button><Button className="market-join" onClick={join}>{onJoin ? "Get early access" : "Join On Tour Live"}<ArrowRight aria-hidden="true" /></Button>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="market-mobile-menu hidden max-[900px]:inline-flex" aria-label="Open navigation"><Menu /></Button></SheetTrigger><SheetContent className="w-[min(340px,90vw)]"><SheetTitle className="mt-6"><BrandLockup size="sm" asLink={false} /></SheetTitle><SheetDescription>The world is your stage.</SheetDescription><nav aria-label="Mobile navigation" className="flex flex-col gap-5 mt-8">{links.map(({ label, to }) => to.startsWith("#") ? <a key={label} href={to} onClick={() => setMenuOpen(false)}>{label}</a> : <Link key={label} to={to} onClick={() => setMenuOpen(false)}>{label}</Link>)}<button className="text-left" onClick={() => { setMenuOpen(false); setAccountAction("login"); }}>Log in</button><Button onClick={join}>{onJoin ? "Get early access" : "Join On Tour Live"}<ArrowRight /></Button></nav></SheetContent></Sheet>
      </div>
    </div></header>
    <Dialog open={accountAction !== null} onOpenChange={(open) => { if (!open) setAccountAction(null); }}><DialogContent className="max-w-md w-[calc(100%-32px)] rounded-card"><DialogTitle>{accountAction === "login" ? "Welcome back." : "Find your side of the stage."}</DialogTitle><DialogDescription>{accountAction === "login" ? "Choose your account to sign in." : "One platform. Two ways to connect."}</DialogDescription><div className="grid gap-3 mt-3">{(["artist", "venue"] as const).map((role) => <Button key={role} variant="outline" asChild className="justify-start h-14"><Link to={`/join/${role}${accountAction === "login" ? "?mode=login" : ""}`} onClick={() => setAccountAction(null)}>{role === "artist" ? <Music2 /> : <Building2 />}{accountAction === "login" ? `Log in as ${role === "artist" ? "an artist" : "a venue"}` : `Join as ${role === "artist" ? "an artist" : "a venue"}`}<ArrowRight className="ml-auto" /></Link></Button>)}</div></DialogContent></Dialog>
  </>;
}
