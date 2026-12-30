import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Music2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import artistImage from "@/assets/artist-portrait-hugel.jpg.asset.json";
import venueImage from "@/assets/venue-ivy-club-night.jpg.asset.json";

type Props = { onJoin?: (role: "artist" | "venue") => void };

export default function MarketplaceHero({ onJoin }: Props) {
  return (
    <section className="market-hero" aria-labelledby="market-headline">
      <div className="market-intro">
        <h1 id="market-headline">The world is<br className="sm:hidden" /> your <span>stage.</span></h1>
        <p className="market-subtitle">
          Connecting artists and venues through location, availability and travel.
        </p>
        {onJoin && <Button className="market-hero-cta" onClick={() => onJoin("artist")}>Get early access<ArrowRight aria-hidden="true" /></Button>}
      </div>
      <div className="market-panels">
        {([
          { role: "artist", label: "For artists", title: "Turn travel into bookings.", description: "Share your availability, showcase your talent and connect with venues wherever you go.", image: artistImage.url, alt: "Portrait of an artist in dark sunglasses and a cream suit", position: "center 18%", width: 1500, height: 1000, Icon: Music2 },
          { role: "venue", label: "For venues", title: "See who's in town.", description: "Discover available performers and find the right talent for your entertainment calendar.", image: venueImage.url, alt: "Packed club night seen from behind the DJ booth, under mirrored disco balls", position: "center 60%", width: 900, height: 600, Icon: Building2 },
        ] as const).map(({ role, label, title, description, image, alt, position, width, height, Icon }) => (
          <article key={role} className="market-panel" aria-label={label}>
            <div className="market-panel-photo"><img src={image} alt={alt} width={width} height={height} style={{ objectPosition: position }} decoding="async" /><span className="market-photo-label"><Icon size={13} aria-hidden="true" />{label}</span></div>
            <div className="market-panel-body">
              <h2>{title}</h2><p>{description}</p>
              {!onJoin && <Button asChild className="market-role-button"><Link to={`/join/${role}`}>Join as {role === "artist" ? "an artist" : "a venue"}<ArrowRight aria-hidden="true" /></Link></Button>}
            </div>
          </article>
        ))}
      </div>
      <div className="market-footnote"><span><MapPin size={14} aria-hidden="true" /> Sydney first. Built for everywhere.</span></div>
    </section>
  );
}
