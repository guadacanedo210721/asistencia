import React, { useState, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

interface MotionCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  id?: string;
  glowColor?: "cyan" | "emerald" | "amber" | "indigo";
}

export const MotionCard: React.FC<MotionCardProps> = ({
  children,
  className = "",
  onClick,
  id,
  glowColor = "cyan",
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Smooth springs for rotation and scaling
  const rotateX = useSpring(0, { damping: 20, stiffness: 120 });
  const rotateY = useSpring(0, { damping: 20, stiffness: 120 });
  const scale = useSpring(1, { damping: 20, stiffness: 125 });
  
  // Spotlight coordinates (glare center)
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useSpring(0, { damping: 20, stiffness: 120 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    
    const rect = cardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    
    // Mouse coordinates relative to the card dimensions
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Normalize coordinates to ranges between -0.5 and 0.5
    const rX = ((mouseY / height) - 0.5) * -12; // tilt max -12 to 12 degrees
    const rY = ((mouseX / width) - 0.5) * 12;
    
    rotateX.set(rX);
    rotateY.set(rY);
    scale.set(1.05); // Elegant scale lift
    
    // Glare circle percentage mapping
    glareX.set((mouseX / width) * 100);
    glareY.set((mouseY / height) * 100);
    glareOpacity.set(0.6); // Visible gloss reflection
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    rotateX.set(0);
    rotateY.set(0);
    scale.set(1);
    glareOpacity.set(0);
  };

  // Define glow colors map
  const glowShadowMap = {
    cyan: "shadow-[0_20px_40px_rgba(34,211,238,0.18)] border-cyan-500/30",
    emerald: "shadow-[0_20px_40px_rgba(16,185,129,0.18)] border-emerald-500/30",
    amber: "shadow-[0_20px_40px_rgba(245,158,11,0.18)] border-amber-500/30",
    indigo: "shadow-[0_20px_40px_rgba(99,102,241,0.18)] border-indigo-500/30",
  };

  const glowBaseMap = {
    cyan: "rgba(34, 211, 238, 0.22)",
    emerald: "rgba(16, 185, 129, 0.22)",
    amber: "rgba(245, 158, 11, 0.22)",
    indigo: "rgba(99, 102, 241, 0.22)",
  };

  // Compute dynamic spotlight reflection styled to the glow theme
  const glareStyle = useTransform(
    [glareX, glareY, glareOpacity],
    ([x, y, op]) => `radial-gradient(circle 130px at ${x}% ${y}%, ${glowBaseMap[glowColor]} 0%, transparent 80%)`
  );

  return (
    <div
      style={{ perspective: "1000px" }}
      className="relative w-full h-full"
    >
      <motion.div
        ref={cardRef}
        id={id}
        onClick={onClick}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          scale,
          transformStyle: "preserve-3d",
        }}
        className={`w-full h-full glass-panel rounded-2xl p-5 border border-cyan-400/10 relative overflow-hidden transition-all duration-200 select-none ${
          isHovered 
            ? `${glowShadowMap[glowColor]} bg-slate-900/90` 
            : "bg-[#060a13]/70 hover:border-cyan-400/20"
        } ${className}`}
      >
        {/* Holographic glowing spotlight reflection reflecting relative cursor position */}
        <motion.div
          className="absolute inset-0 pointer-events-none z-10 mix-blend-overlay"
          style={{
            background: glareStyle,
            opacity: glareOpacity,
          }}
        />

        {/* 3D Depth Spacer promoting lift of nested contents */}
        <div 
          style={{ transform: "translateZ(25px)" }} 
          className="relative w-full h-full transition-transform duration-300"
        >
          {children}
        </div>
      </motion.div>
    </div>
  );
};
