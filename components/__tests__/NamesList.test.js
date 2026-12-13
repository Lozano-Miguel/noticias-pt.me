import { describe, test, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NamesList from "../NamesList.jsx";

describe("NamesList", () => {
  test("renders each name with its position and count, in order, with a dotted leader", () => {
    const html = renderToStaticMarkup(
      createElement(NamesList, {
        names: [
          { name: "Montenegro", count: 212 },
          { name: "Benfica", count: 143 },
        ],
      }),
    );

    const order = ["1", "Montenegro", "212", "2", "Benfica", "143"].map((text) => html.indexOf(`>${text}<`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("border-dotted");
  });

  test("renders nothing for an empty list", () => {
    expect(renderToStaticMarkup(createElement(NamesList, { names: [] }))).toBe("");
  });
});
