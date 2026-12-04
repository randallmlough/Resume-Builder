// Cover Letter Template (Typst)
// Reads /resume.json, /config.json, and includes /cover-letter-body.typ from the virtual filesystem.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1f79c7"), "#1f79c7"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "5a5a5a"), "#5a5a5a"))
#let ink = rgb("#1a1a1a")

#let body-font = ("Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let serif-font = ("Merriweather", "Liberation Serif", "DejaVu Serif")

#let page-marker-hide = cfg.at("page_marker", default: (:)).at("hide", default: false)
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let sep = [#h(0.45em)#text(fill: muted)[|]#h(0.45em)]
#let bullet-marker = pad(top: 3.4pt, circle(radius: 1.35pt, fill: ink))

#set document(
  title: data.at("name", default: "Cover Letter") + " — Cover Letter",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: 0.78in, right: 0.78in, top: 0.58in, bottom: 0.65in),
  footer-descent: 0.16in,
  footer: context {
    if not page-marker-hide and counter(page).get().first() > 1 {
      align(center, text(font: body-font, size: 8.6pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)|#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: 10pt,
  fill: rgb("#111111"),
  lang: "en",
  hyphenate: false,
)

// ==========================================
// HEADER
// ==========================================
#let contact = data.at("contact", default: (:))
#let contact-items = ()
#if not contact-hide {
  let phone = str(contact.at("phone", default: "")).trim()
  if phone != "" {
    contact-items.push(link("tel:" + phone)[#phone])
  }
  let email = str(contact.at("email", default: "")).trim()
  if email != "" {
    contact-items.push(link("mailto:" + email)[#email])
  }
  let linkedin = str(contact.at("linkedin", default: "")).trim()
  if linkedin != "" {
    contact-items.push(link(ensure-url(linkedin))[LinkedIn])
  }
  let github = str(contact.at("github", default: "")).trim()
  if github != "" {
    contact-items.push(link(ensure-url(github))[GitHub])
  }
}

#align(center)[
  #stack(
    dir: ttb,
    spacing: 5.5pt,
    text(font: serif-font, size: 24pt, weight: "bold", fill: accent)[#smallcaps(data.at("name", default: ""))],
    ..if contact-items.len() > 0 {
      (text(size: 9.4pt)[#contact-items.join(sep)],)
    } else {
      ()
    },
  )
]

#v(10pt, weak: true)
#line(length: 100%, stroke: 0.5pt + luma(200))
#v(20pt, weak: true)

// ==========================================
// BODY (Merriweather serif)
// ==========================================
#set text(font: serif-font, size: 10.3pt, fill: ink)
#set par(
  first-line-indent: 0pt,
  leading: 0.68em,
  spacing: 16.5pt,
  justify: false,
)
#set list(
  marker: bullet-marker,
  indent: 0.9em,
  body-indent: 0.55em,
  tight: false,
  spacing: 8pt,
)
#set enum(
  indent: 0.9em,
  body-indent: 0.55em,
  tight: false,
  spacing: 8pt,
)
#show link: it => text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent.lighten(25%))[#it]]
#show raw.where(block: false): it => box(
  fill: luma(244),
  inset: (x: 3pt, y: 0pt),
  outset: (y: 2pt),
  radius: 2pt,
  text(size: 9.2pt, fill: rgb("#222222"))[#it],
)

#include "/cover-letter-body.typ"
