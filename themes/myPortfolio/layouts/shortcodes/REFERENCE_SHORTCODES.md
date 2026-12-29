# Shortcode reference

Shortcodes add interactive pieces to a post. Write them with `{{< … >}}`, not `{{% … %}}`: the live site
removes raw HTML from Markdown, so the `%` form loses the fold.

## contrast-demo

Two color pickers and a live answer to "Can people read this?". Colors must be written as `#rrggbb`.

```text
{{< contrast-demo text="#767676" background="#ffffff" >}}
```

## deeper

Technical detail, folded away so other readers can skip it. The text in quotes finishes "Go deeper: …".

```text
{{< deeper "how the ratio is worked out" >}}
Markdown goes here.
{{< /deeper >}}
```

## check

A question with a hidden answer.

```text
{{< check "Does passing mean easy to read?" >}}
Not always. It is the minimum.
{{< /check >}}
```

## storybook-link

A card pointing to a component in [Storybook](../../../../stories/README.md). It links only where Storybook is
available, such as the develop site.

```text
{{< storybook-link story="components-badge--default" title="Badge" description="Small status labels" section="Components" >}}
```

## Add another

Put `my-shortcode.html` in this folder, describe its use in a comment at the top, and add it here and to the
[command catalog](../../../../docs/commands.md#shortcodes-for-posts).

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Theme](../../README.md) · [CMS usage](../../../../docs/content-management/cms-usage-guide.md)

[Documentation home](../../../../docs/README.md) · [Commands](../../../../docs/commands.md)

<!-- docs-map:end -->
