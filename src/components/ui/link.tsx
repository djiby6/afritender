"use client";

import * as React from "react";

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  className?: string;
}

export function Link({ className, children, ...props }: LinkProps) {
  return (
    <a
      className={[
        "text-slate-900 font-medium transition-colors hover:underline",
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </a>
  );
}
