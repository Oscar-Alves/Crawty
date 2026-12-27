export default function HeroArchitecture({ className = '' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 630 306"
      preserveAspectRatio="xMaxYMax meet"
      className={`pointer-events-none absolute right-0 bottom-0 hidden h-full w-[54%] lg:block ${className}`}
    >
      <defs>
        <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M26 0H0v26" fill="none" stroke="#8da38a" strokeOpacity=".22" />
        </pattern>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6 6 0" stroke="#c6d595" strokeOpacity=".36" />
        </pattern>
      </defs>
      <path d="M180 0H630V306H90Z" fill="url(#grid)" />
      <circle cx="463" cy="127" r="76" fill="#bacb80" />
      <circle cx="463" cy="127" r="92" fill="none" stroke="#aaba83" strokeOpacity=".46" strokeDasharray="2 6" />
      <g stroke="#c8d598" strokeWidth="1.1" strokeLinejoin="round">
        <path d="m127 222 162-88 170 66-161 88Z" fill="#24463a" />
        <path d="m289 134 170 66v100H289Z" fill="#2f5041" />
        <path d="M127 222 289 134v172H127Z" fill="#1b3e33" />
        <path d="m113 226 176-99 185 72-13 8-172-66-164 92Z" fill="#91a66e" />
        <path d="M300 168l151 57v81H300z" fill="#18392e" />
        <path d="M311 185v121m31-110v110m31-98v98m31-86v86m31-75v75M302 224l149 53" />
        <path d="m146 236 127-68v138H146Z" fill="url(#hatch)" />
        <path d="m171 243 76-40v103h-76Z" fill="#2f5041" />
        <path d="m181 249 56-30v87h-56Z" fill="#17382e" />
        <path d="M208 236v70" />
        <path d="m398 237 138-61 93 36v94H398Z" fill="#385745" />
        <path d="m398 237 138-61 93 36-139 61Z" fill="#53705a" />
        <path d="m490 273 139-61v94H490z" fill="#28483a" />
        <path d="m514 275 94-42v73h-94z" fill="url(#hatch)" />
        <path d="m398 237 92 36v33h-92z" fill="#1d3e32" />
        <path
          d="M70 293h86m309-244v-9m0 176v-9m-87-80h-9m185 0h-9M96 275v30m-8-15h16m464-155v25m-12-12h24"
          fill="none"
          opacity=".7"
        />
      </g>
    </svg>
  );
}
