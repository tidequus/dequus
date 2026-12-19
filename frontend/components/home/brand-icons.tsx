import { cn } from "cn";

type IconProps = { className?: string };

/** TIDEQUUS 로고의 용 머리. 배경이 있는 원 안에 넣어 쓴다. */
export function DragonIcon({ className }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="18 46 246 246" className={className}>
      <g fill="#8FB0FF" stroke="#8FB0FF" strokeWidth="8" strokeLinejoin="round">
        <path d="M104 150 L64 152 L80 188 L40 202 L68 234 L28 258 L66 282 L38 314 L82 326 L70 360 L112 356 L130 300 Z" />
        <path d="M128 134 C104 120 88 96 88 62 C106 86 132 94 160 108 Z" />
      </g>
      <path
        fill="#4B74FF"
        stroke="#4B74FF"
        strokeWidth="8"
        strokeLinejoin="round"
        d="M150 108 C172 104 190 118 198 136 C204 154 214 164 226 168 C238 166 246 176 246 190 C248 206 244 226 232 234 C212 244 188 240 172 246 C160 252 156 266 160 282 C172 330 206 372 262 384 C326 394 384 376 424 334 C416 330 408 326 398 324 C424 306 456 300 486 268 C496 312 488 352 462 386 C460 376 456 366 450 358 C404 420 330 454 250 444 C150 428 74 350 70 250 C68 180 96 116 150 108 Z"
      />
      <path d="M234 208C212 214 192 210 176 200" fill="none" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" />
      <circle cx="229" cy="186" r="5" fill="#FFFFFF" />
      <path d="M142 146C156 144 174 154 182 172C164 180 144 170 142 146Z" fill="#FFFFFF" />
      <circle cx="165" cy="162" r="7" fill="#0B1640" />
    </svg>
  );
}

/** 직접 그린 돋보기. */
export function MagnifierIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="10" cy="10" r="6.75" strokeWidth="2.25" />
      <path d="M15.4 15.4L20.5 20.5" strokeWidth="3.25" />
      <path d="M6.9 9.6A3.2 3.2 0 0 1 9.6 6.9" strokeWidth="1.5" />
    </svg>
  );
}

/** TIDEQUUS 로고의 말 머리. 갈기 색(maneClassName)으로 프로젝트를 구분한다. */
export function HorseIcon({ className, maneClassName }: IconProps & { maneClassName: string }) {
  return (
    <svg aria-hidden="true" viewBox="250 46 254 254" className={className}>
      <path
        className={cn("stroke-8 [stroke-linejoin:round]", maneClassName)}
        d="M360 92 C396 62 438 70 464 98 C448 98 440 100 434 104 C464 116 484 142 490 174 C476 164 466 162 458 164 C480 188 490 220 486 252 C476 238 466 232 458 232 C470 260 470 290 460 316 C446 296 420 270 404 240 Z"
      />
      <path
        className="fill-[#0B1640] stroke-[#0B1640] stroke-8 [stroke-linejoin:round] dark:fill-white dark:stroke-white"
        d="M362 62 C344 78 336 98 336 116 C316 134 304 164 294 196 C286 216 270 228 267 248 C264 270 280 284 299 282 C312 281 320 272 334 268 C348 265 358 270 363 282 C364 308 340 334 318 362 C302 384 296 404 296 428 L420 400 C452 350 452 262 430 196 C418 160 400 134 380 118 C380 98 374 78 362 62 Z"
      />
      <g className="fill-white stroke-white dark:fill-[#0B1640] dark:stroke-[#0B1640]">
        <path d="M278 259C292 261 302 257 310 249" fill="none" strokeWidth="8" strokeLinecap="round" />
        <circle cx="288" cy="234" r="5" stroke="none" />
        <circle cx="340" cy="186" r="14" stroke="none" />
      </g>
      <circle cx="336" cy="184" r="6" className="fill-[#0B1640] dark:fill-white" />
    </svg>
  );
}
