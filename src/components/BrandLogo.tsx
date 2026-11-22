import logo from "../assets/inmuconnect-logo.png";
import mark from "../assets/inmuconnect-mark.png";
import "./BrandLogo.css";

export default function BrandLogo({ compactOnMobile = false }: { compactOnMobile?: boolean }) {
  const layout = compactOnMobile ? "brand-logo brand-logo-compact" : "brand-logo";

  return (
    <picture className={`${layout} block max-w-full dark:rounded-xs dark:bg-white dark:ring-4 dark:ring-white`}>
      {compactOnMobile && <source media="(max-width: 400px)" srcSet={mark} width={128} height={128} />}
      <img src={logo} alt="InmuConnect" width={720} height={123} className="block h-auto w-full" />
    </picture>
  );
}
