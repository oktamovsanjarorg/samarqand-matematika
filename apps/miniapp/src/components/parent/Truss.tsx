/** Logodagi peshtoq (docs/redesign/mockups): to'q ko'k blok bezagi va kutish holati belgisi */
export function Truss({ width, className }: { width: number; className?: string }) {
  return (
    <svg
      width={width}
      viewBox="60 70 534 462"
      fill="none"
      stroke="currentColor"
      strokeWidth="9"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M88 516 174 372 326 88 478 372 567 516M174 516V174H478V516M174 174 245 237H408L478 174M279 174 326 237 373 174" />
      <path d="M245 516V355C250 305 285 275 326 257C367 275 402 305 408 355V516M245 355V237M408 355V237M245 372H120M408 372H533" />
      <path d="M174 372 245 516H88V243M478 372 408 516H567V243M131 516 103 243M522 516 550 243M75 219H113L104 243H85ZM543 219H581L571 243H553Z" />
    </svg>
  );
}
