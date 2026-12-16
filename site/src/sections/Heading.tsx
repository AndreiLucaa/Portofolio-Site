/* A section title printed in two colours. The second one slides into register
   as the title enters the page. The movement itself is in the stylesheet. */
export function Heading({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="heading">
      <span data-text={children}>{children}</span>
    </h2>
  );
}
