/** Logodagi peshtoq (Registon). Rang matndan olinadi: `stroke` currentColor */
export function Logo(props: { className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="60 70 534 462"
      fill="none"
      stroke="currentColor"
      strokeWidth={props.strokeWidth ?? 16}
      strokeLinejoin="round"
      aria-hidden="true"
      className={props.className}
    >
      <path d="M88 516 174 372 326 88 478 372 567 516M174 516V174H478V516M174 174 245 237H408L478 174" />
      <path d="M279 174 326 237 373 174M245 516V355C250 305 285 275 326 257C367 275 402 305 408 355V516" />
      <path d="M245 355V237M408 355V237M245 372H120M408 372H533M174 372 245 516H88V243M478 372 408 516H567V243" />
      <path d="M131 516 103 243M522 516 550 243M75 219H113L104 243H85ZM540 219H578L568 243H549Z" />
    </svg>
  );
}
