import { Link } from "react-router-dom";
import { FaFacebook, FaInstagram, FaWhatsapp } from "react-icons/fa";
import { FiMail, FiPhone, FiMapPin } from "react-icons/fi";
import { BrandLogo } from "./MainHeader";

const helpLinks = [
  { to: "/privacy-policy", label: "Privacy Policy" },
  { to: "/enter-tracking", label: "Track your order" },
  { to: "/refund-policy", label: "Returns & Refunds" },
  { to: "/shipping-policy", label: "Shipping Policy" },
  { to: "/terms", label: "Terms & Conditions" },
];

const shopLinks = [
  { to: "/shop", label: "Shop all laptops" },
  { to: "/cart", label: "Cart" },
  { to: "/favorite", label: "Wishlist" },
  { to: "/profile", label: "My account" },
  { to: "/contact", label: "Contact us" },
];

const socials = [
  { href: "https://www.facebook.com/profile.php?id=1743487109&mibextid=wwXIfr", icon: FaFacebook, label: "Facebook" },
  { href: "https://www.instagram.com/maheshwari_computers?igsh=MThlampnYnYxdmlnbw==&utm_source=qr", icon: FaInstagram, label: "Instagram" },
  { href: "https://wa.me/919414173244", icon: FaWhatsapp, label: "WhatsApp" },
];

const FooterCol = ({ title, links }) => (
  <div>
    <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">{title}</h3>
    <ul className="space-y-2.5">
      {links.map((l) => (
        <li key={l.to}>
          <Link to={l.to} className="text-sm text-slate-400 transition hover:text-white">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

const Footer = () => (
  <footer className="mt-16 bg-ink text-slate-300">
    <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-5">
        <BrandLogo light />
        <p className="text-sm leading-relaxed text-slate-400">
          Certified refurbished &amp; used laptops — Dell, HP, Lenovo, Apple and more — tested, warrantied and
          delivered to your door.
        </p>
        <div className="flex gap-2">
          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-slate-300 ring-1 ring-white/10 transition hover:bg-brand-600 hover:text-white"
            >
              <s.icon aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>

      <FooterCol title="Shop" links={shopLinks} />
      <FooterCol title="Help" links={helpLinks} />

      <div>
        <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Visit us</h3>
        <ul className="space-y-3 text-sm text-slate-400">
          <li className="flex gap-3">
            <FiMapPin className="mt-0.5 shrink-0 text-brand-400" />
            <span>
              Gori Kunj, Below United India Insurance, Opp IDBI Bank, Kankroli, Rajsamand, Rajasthan 313324
            </span>
          </li>
          <li className="flex items-center gap-3">
            <FiPhone className="shrink-0 text-brand-400" />
            <a href="tel:9414173244" className="hover:text-white">94141 73244</a>
          </li>
          <li className="flex items-center gap-3">
            <FiMail className="shrink-0 text-brand-400" />
            <a href="mailto:maheshwaricmp@gmail.com" className="break-all hover:text-white">maheshwaricmp@gmail.com</a>
          </li>
        </ul>
        <div className="mt-4 overflow-hidden rounded-xl ring-1 ring-white/10">
          <iframe
            title="Shop location"
            src="https://www.google.com/maps?q=Maheshwari%20Computer,%20%20united%20India%20Insurance,%20Opp%20IDBI%20Bank,%20Kankroli,%20Rajsamand,%20Rajasthan&output=embed"
            width="100%"
            height="130"
            loading="lazy"
            className="grayscale-[40%]"
            style={{ border: 0 }}
          />
        </div>
      </div>
    </div>

    <div className="border-t border-white/10">
      <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
        <p>© {new Date().getFullYear()} Maheshwari Computer Services. All rights reserved.</p>
        <p>Refurb Bazar · Quality you can trust</p>
      </div>
    </div>
  </footer>
);

export default Footer;
