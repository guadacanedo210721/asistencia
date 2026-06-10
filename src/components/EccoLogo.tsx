import React from "react";

interface EccoLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "custom";
  showText?: boolean;
  showTagline?: boolean;
}

export default function EccoLogo({
  className = "",
  size = "md",
  showText = true, // Ignored since brand identity is now fully baked into the sleek image
  showTagline = true,
}: EccoLogoProps) {
  // Dimension mappings for the logo image
  const sizeClasses = {
    sm: "h-8 sm:h-10",
    md: "h-16 sm:h-20",
    lg: "h-28 sm:h-32",
    xl: "h-40 sm:h-48",
    custom: "w-full h-full"
  }[size];

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      {/* Sleek corporate image logo */}
      <img
        src="/image/eccobionics_logo.png"
        alt="eccoBionics Innovación que Transforma Vidas"
        referrerPolicy="no-referrer"
        className={`${sizeClasses} object-contain select-none filter drop-shadow-[0_4px_12px_rgba(6,237,214,0.15)] rounded-lg`}
      />
    </div>
  );
}
