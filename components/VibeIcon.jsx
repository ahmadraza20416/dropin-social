"use client"

const VIBE_CONFIG = {
  chill: {
    emoji: "😌",
    label: "Chill",
    color: "text-indigo-700",
    bg: "bg-indigo-100/70",
    border: "border-indigo-200",
    gradient: "from-indigo-400 to-blue-400",
    hex: "#6366f1",
  },
  coffee: {
    emoji: "☕",
    label: "Coffee",
    color: "text-amber-700",
    bg: "bg-amber-100/70",
    border: "border-amber-200",
    gradient: "from-amber-400 to-yellow-400",
    hex: "#d97706",
  },
  chai: {
    emoji: "🫖",
    label: "Chai",
    color: "text-orange-700",
    bg: "bg-orange-100/70",
    border: "border-orange-200",
    gradient: "from-orange-400 to-amber-400",
    hex: "#ea580c",
  },
  food: {
    emoji: "🍕",
    label: "Food",
    color: "text-red-700",
    bg: "bg-red-100/70",
    border: "border-red-200",
    gradient: "from-red-400 to-orange-400",
    hex: "#dc2626",
  },
  burger: {
    emoji: "🍔",
    label: "Burger",
    color: "text-yellow-700",
    bg: "bg-yellow-100/70",
    border: "border-yellow-200",
    gradient: "from-yellow-400 to-orange-400",
    hex: "#ca8a04",
  },
  pizza: {
    emoji: "🍕",
    label: "Pizza",
    color: "text-red-700",
    bg: "bg-red-100/70",
    border: "border-red-200",
    gradient: "from-red-400 to-orange-400",
    hex: "#ea580c",
  },
  dessert: {
    emoji: "🍰",
    label: "Dessert",
    color: "text-pink-700",
    bg: "bg-pink-100/70",
    border: "border-pink-200",
    gradient: "from-pink-400 to-rose-400",
    hex: "#db2777",
  },
  walk: {
    emoji: "🚶",
    label: "Walk",
    color: "text-emerald-700",
    bg: "bg-emerald-100/70",
    border: "border-emerald-200",
    gradient: "from-emerald-400 to-green-400",
    hex: "#059669",
  },
  drinks: {
    emoji: "🍸",
    label: "Drinks",
    color: "text-violet-700",
    bg: "bg-violet-100/70",
    border: "border-violet-200",
    gradient: "from-violet-400 to-purple-400",
    hex: "#7c3aed",
  },
  anything: {
    emoji: "✨",
    label: "Anything",
    color: "text-cyan-700",
    bg: "bg-cyan-100/70",
    border: "border-cyan-200",
    gradient: "from-cyan-400 to-teal-400",
    hex: "#0891b2",
  },
}

export function getVibeConfig(vibe) {
  return VIBE_CONFIG[vibe] || VIBE_CONFIG.anything
}

export function VibeIcon({ vibe, size = "md", showLabel = false, selected = false, onClick, className = "" }) {
  const config = getVibeConfig(vibe)
  const sizes = {
    sm: "h-8 w-8 text-sm",
    md: "h-10 w-10 text-lg",
    lg: "h-14 w-14 text-2xl",
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        group relative inline-flex flex-col items-center gap-1.5
        transition-all duration-300 ease-spring
        ${onClick ? "cursor-pointer" : "cursor-default"}
        ${className}
      `}
    >
      <span
        className={`
          ${sizes[size]}
          inline-flex items-center justify-center rounded-2xl
          border ${config.border} ${config.bg}
          transition-all duration-300
          ${selected
            ? `ring-2 ring-brand-400 scale-110 shadow-soft-md ${config.bg}`
            : "hover:scale-105 hover:shadow-soft"
          }
        `}
      >
        <span className="transition-transform duration-200 group-hover:scale-110">
          {config.emoji}
        </span>
      </span>
      {showLabel && (
        <span className={`text-xs font-semibold capitalize transition-colors ${selected ? "text-surface-900" : "text-surface-500"}`}>
          {config.label}
        </span>
      )}
      {selected && (
        <span className="absolute -bottom-1 h-1 w-5 rounded-full bg-brand-500" />
      )}
    </button>
  )
}

export function VibePill({ vibe, className = "" }) {
  const config = getVibeConfig(vibe)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${config.bg} ${config.color} border ${config.border} ${className}`}>
      <span>{config.emoji}</span>
      {config.label}
    </span>
  )
}
