import * as React from "react";
import { cn } from "@/lib/utils";

// The redesign's card spacing (16 × 20) and title size apply only where the caller kept the defaults: a card that sets
// its own padding or size (a table flush to the edge, a compact tile) must not get the redesign's values on top.
const OWN_PADDING = /(^|\s)(\S+:)?p[xytblr]?-/;
const OWN_TEXT_SIZE = /(^|\s)(\S+:)?text-(xs|sm|base|lg|\d?xl)\b/;
const unless = (className: string | undefined, pattern: RegExp, classes: string) => (className && pattern.test(className) ? undefined : classes);

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-ui-card=""
      className={cn("rounded-lg border bg-card text-card-foreground", className)}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-ui-card-header=""
      className={cn("flex flex-col space-y-1.5 p-6", unless(className, OWN_PADDING, "v2:px-5 v2:py-4"), className)}
      {...props}
    />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn("text-xl font-semibold leading-tight tracking-tight", unless(className, OWN_TEXT_SIZE, "v2:text-base"), className)}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("p-6 pt-0", unless(className, OWN_PADDING, "v2:px-5 v2:pb-4"), className)} {...props} />
  )
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center p-6 pt-0", unless(className, OWN_PADDING, "v2:px-5 v2:pb-4"), className)}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooter";

// Spelled out, so that Tailwind finds the classes.
const ROW_SPANS = {
  2: "row-span-2",
  3: "row-span-3",
  4: "row-span-4",
  5: "row-span-5",
  6: "row-span-6",
} as const;

// The same, from a width: a plain column below it. The number of rows is a variable, so that a class is not spelled out for each.
const FROM = {
  sm: "sm:grid sm:grid-rows-subgrid sm:gap-y-0 sm:[grid-row:span_var(--aligned-rows)]",
  md: "md:grid md:grid-rows-subgrid md:gap-y-0 md:[grid-row:span_var(--aligned-rows)]",
  lg: "lg:grid lg:grid-rows-subgrid lg:gap-y-0 lg:[grid-row:span_var(--aligned-rows)]",
} as const;

interface AlignedCardProps extends React.HTMLAttributes<HTMLDivElement> {
  rows: keyof typeof ROW_SPANS;
  from?: keyof typeof FROM;
}

/**
 * A card for a grid of cards that are made of the same sections: the title, the text, the list and the button of every card of a row
 * start at the same height, whatever the length of their texts (a title on two lines in one card no longer pushes down only its own
 * text and button). The card is a subgrid of the grid it is in, so the sections are the rows of that grid: the height of a row is
 * the tallest section of it among the cards of the row, and a card that has less in a row keeps the room free.
 *
 * Each direct child is a row: a section of several elements is one wrapper, and a section that a card does not have is an empty
 * `<div />`, which keeps the others in their place. The card has no gap between the rows: spacing is by margin, on the section it
 * is under. The padding is the card's, so the sections need none. The grid is the usual `grid gap-6 md:grid-cols-3`; the card
 * is the child, and it takes its rows from the grid whatever the number of columns, a phone included (unless `from` says otherwise).
 *
 * A row that is empty in every card of a line still takes the gap of the grid, because the gap is the grid's and not the card's: a
 * section that none of the cards of the grid has is left out of all of them (the grid knows its list: see `rows`), and the
 * placeholder is only for a section that some of them have.
 */
const AlignedCard = React.forwardRef<HTMLDivElement, AlignedCardProps>(({ rows, from, className, style, ...props }, ref) =>
  from ? (
    <Card
      ref={ref}
      className={cn("flex flex-col p-6", FROM[from], className)}
      style={{ ...style, "--aligned-rows": rows } as React.CSSProperties}
      {...props}
    />
  ) : (
    <Card ref={ref} className={cn("grid grid-rows-subgrid gap-y-0 p-6", ROW_SPANS[rows], className)} style={style} {...props} />
  ),
);
AlignedCard.displayName = "AlignedCard";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, AlignedCard };
