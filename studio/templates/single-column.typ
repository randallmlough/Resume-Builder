// Single-column Resume Template (Typst + Merriweather / Merriweather Sans)

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1f79c7"), "#1f79c7"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "5a5a5a"), "#5a5a5a"))
#let ink = rgb("#141414")
#let rule-color = rgb("#2b2b2b")

#let body-font = ("Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let heading-font = ("Merriweather", "Liberation Serif", "DejaVu Serif")

#let page-marker-hide = cfg.at("page_marker", default: (:)).at("hide", default: false)
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)
#let summary-hide = cfg.at("summary", default: (:)).at("hide", default: false)
#let skills-hide = cfg.at("skills", default: (:)).at("hide", default: false)
#let projects-hide = cfg.at("projects", default: (:)).at("hide", default: false)
#let education-hide = cfg.at("education", default: (:)).at("hide", default: false)

#let exp-cfg = cfg.at("experience", default: (:))
#let exp-hide = exp-cfg.at("hide", default: false)
#let exp-hide-overview = exp-cfg.at("hide_overview", default: false)
#let exp-hide-location = exp-cfg.at("hide_location", default: false)
#let exp-hide-date = exp-cfg.at("hide_date", default: true)
#let exp-hide-tech = exp-cfg.at("hide_technologies", default: true)

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let render-multiline(s) = {
  let parts = str(s).replace("\r\n", "\n").trim().split("\n")
  parts.join(linebreak())
}

// Subtle inline separator used across header, company metadata, projects, and footer
#let sep = [#h(0.45em)#text(fill: muted)[|]#h(0.45em)]

// Crisp solid bullet optically centered on the first line's x-height
#let bullet-marker = pad(top: 3.05pt, circle(radius: 1.3pt, fill: ink))

#set document(
  title: data.at("name", default: "Resume") + " — Resume",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: 0.52in, right: 0.52in, top: 0.52in, bottom: 0.54in),
  footer-descent: 0.16in,
  footer: context {
    if not page-marker-hide and counter(page).get().first() > 1 {
      align(center, text(size: 8.6pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)|#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: 9.6pt,
  fill: ink,
  lang: "en",
  hyphenate: false,
)

#set par(
  justify: false,
  leading: 0.46em,
  spacing: 0.55em,
)

// Section heading with Merriweather small-caps + full-width rule directly underneath
#let resume-section(title) = {
  v(19pt, weak: true)
  block(sticky: true, below: 8.5pt)[
    #stack(
      dir: ttb,
      spacing: 2.8pt,
      text(font: heading-font, size: 11.6pt, weight: "regular", fill: ink)[#smallcaps(title)],
      line(length: 100%, stroke: 0.55pt + rule-color),
    )
  ]
}

// Clean bullet list: tight wrapped lines within an item, clear separation between items,
// and a crisp marker pinned optically to the first line's x-height.
#let bullet-list(items) = {
  let clean = items.map(s => str(s).trim()).filter(s => s != "")
  if clean.len() > 0 {
    block(above: 5.5pt, below: 0pt)[
      #set text(size: 9.5pt)
      #set par(leading: 0.38em)
      #list(
        marker: bullet-marker,
        indent: 0.85em,
        body-indent: 0.55em,
        tight: false,
        spacing: 7pt,
        ..clean.map(item => render-multiline(item))
      )
    ]
  }
}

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
    text(font: heading-font, size: 24.5pt, weight: "bold", fill: accent)[#smallcaps(data.at("name", default: ""))],
    ..if contact-items.len() > 0 {
      (text(size: 9.4pt)[#contact-items.join(sep)],)
    } else {
      ()
    },
  )
]
#v(2pt)

// ==========================================
// OVERVIEW
// ==========================================
#let summary = str(data.at("summary", default: "")).trim()
#if not summary-hide and summary != "" [
  #resume-section("Overview")
  #text(size: 9.6pt)[#render-multiline(summary)]
]

// ==========================================
// EXPERIENCE
// ==========================================
#let visible-exp = data.at("experience", default: ()).filter(j => not j.at("hide", default: false))
#if not exp-hide and visible-exp.len() > 0 [
  #resume-section("Experience")
  #for (j-idx, job) in visible-exp.enumerate() {
    let loc = str(job.at("location", default: "")).trim()
    let start-d = str(job.at("startDate", default: "")).trim()
    let end-d = str(job.at("endDate", default: "")).trim()
    let overview = str(job.at("overview", default: "")).trim()
    let positions = job.at("positions", default: ())
    let techs = job.at("technologies", default: ()).map(t => str(t).trim()).filter(t => t != "")

    if j-idx > 0 { v(16.5pt, weak: true) }

    // Helper to render one position
    let render-position(pos) = {
      let p-start = str(pos.at("startDate", default: "")).trim()
      let p-end = str(pos.at("endDate", default: "")).trim()
      let p-dates = if p-start != "" and p-end != "" { p-start + " – " + p-end } else { p-start + p-end }
      let resps = pos.at("responsibilities", default: ())

      block(sticky: true, below: 0pt)[
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          align: (left + bottom, right + bottom),
          [#text(size: 9.7pt, weight: "bold", style: "italic")[#pos.at("title", default: "")]],
          [#text(size: 9.2pt, style: "italic", fill: muted)[#p-dates]],
        )
      ]
      bullet-list(resps)
    }

    let has-overview = not exp-hide-overview and overview != ""
    let company-header = block(sticky: true, above: 0pt, below: if has-overview { 9.5pt } else { 6.5pt })[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [
          #text(size: 11.8pt, weight: "bold", fill: accent)[#job.at("company", default: "")]
          #if not exp-hide-location and loc != "" [
            #text(size: 8.7pt, fill: muted)[#h(0.45em)|#h(0.45em)#loc]
          ]
        ],
        [
          #if not exp-hide-date and start-d != "" [
            #let c-dates = if end-d != "" { start-d + " – " + end-d } else { start-d }
            #text(size: 8.7pt, fill: muted)[#c-dates]
          ]
        ],
      )
      #if has-overview [
        #block(above: 6.5pt, below: 0pt)[
          #set par(leading: 0.42em)
          #text(size: 8.7pt, fill: muted)[#render-multiline(overview)]
        ]
      ]
    ]

    // Keep company header + first role together so a company never orphans near the bottom of a page.
    if positions.len() > 0 {
      let first-pos = positions.at(0)
      let first-resps = first-pos.at("responsibilities", default: ())
      let keep-all-first = first-resps.len() <= 5
      if keep-all-first {
        block(breakable: false, above: 0pt, below: 0pt)[
          #company-header
          #render-position(first-pos)
        ]
      } else {
        company-header
        render-position(first-pos)
      }
      for pos in positions.slice(1) {
        v(10pt, weak: true)
        let resps = pos.at("responsibilities", default: ())
        if resps.len() <= 4 {
          block(breakable: false, above: 0pt, below: 0pt)[#render-position(pos)]
        } else {
          render-position(pos)
        }
      }
    } else {
      block(breakable: false, above: 0pt, below: 0pt)[#company-header]
    }

    if not exp-hide-tech and techs.len() > 0 {
      v(4.5pt, weak: true)
      text(size: 8.6pt, style: "italic", fill: muted)[Technologies: #techs.join(", ")]
    }
  }
]

// ==========================================
// PROJECTS
// ==========================================
#let visible-projects = data.at("projects", default: ()).filter(p => not p.at("hide", default: false))
#if not projects-hide and visible-projects.len() > 0 [
  #resume-section("Projects")
  #for (p-idx, proj) in visible-projects.enumerate() {
    if p-idx > 0 { v(13pt, weak: true) }
    let techs = proj.at("technologies", default: ()).map(t => str(t).trim()).filter(t => t != "")
    let web-url = str(proj.at("url", default: "")).trim()
    let gh-url = str(proj.at("github", default: "")).trim()
    let links = ()
    if web-url != "" {
      links.push(link(ensure-url(web-url))[#text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent)[Website]]])
    }
    if gh-url != "" {
      links.push(link(ensure-url(gh-url))[#text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent)[GitHub]]])
    }

    block(sticky: true, below: 0pt)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [
          #text(size: 9.8pt, weight: "bold")[#proj.at("name", default: "")]
          #if techs.len() > 0 [
            #sep#text(size: 9.1pt, style: "italic", fill: muted)[#techs.join(", ")]
          ]
        ],
        [#text(size: 9.2pt)[#links.join(sep)]],
      )
    ]
    bullet-list(proj.at("items", default: ()))
  }
]

// ==========================================
// TECHNICAL SKILLS
// ==========================================
#let raw-skills = data.at("skills", default: ())
#if not skills-hide and raw-skills.len() > 0 [
  #resume-section("Technical Skills")
  #let categories = ()
  #for sk in raw-skills {
    let cat-name = if type(sk) == dictionary { str(sk.at("category", default: "Other")).trim() } else { "Other" }
    let sk-name = if type(sk) == dictionary { str(sk.at("name", default: "")).trim() } else if type(sk) == array { str(sk.at(0, default: "")).trim() } else { str(sk).trim() }
    if sk-name != "" {
      let idx = categories.position(c => c.name == cat-name)
      if idx == none {
        categories.push((name: cat-name, values: (sk-name,)))
      } else {
        categories.at(idx).values.push(sk-name)
      }
    }
  }
  #block(above: 0pt, below: 0pt)[
    #set par(leading: 0.40em)
    #grid(
      columns: (auto, 1fr),
      column-gutter: 1.1em,
      row-gutter: 4.8pt,
      align: (left + top, left + top),
      ..categories.map(c => (
        text(size: 9.5pt, weight: "bold")[#c.name:],
        text(size: 9.5pt)[#c.values.join(", ")],
      )).flatten()
    )
  ]
]

// ==========================================
// EDUCATION
// ==========================================
#let visible-edu = data.at("education", default: ()).filter(e => not e.at("hide", default: false))
#if not education-hide and visible-edu.len() > 0 [
  #resume-section("Education")
  #for (e-idx, edu) in visible-edu.enumerate() {
    if e-idx > 0 { v(7.5pt, weak: true) }
    let inst = str(edu.at("institution", default: "")).trim()
    let college = str(edu.at("college", default: "")).trim()
    let title-text = if college != "" { inst + ", " + college } else { inst }
    let start-d = str(edu.at("startDate", default: "")).trim()
    let end-d = str(edu.at("endDate", default: "")).trim()
    let dates = if start-d != "" and end-d != "" { start-d + " – " + end-d } else { start-d + end-d }
    let deg = str(edu.at("degree", default: "")).trim()
    let gpa = str(edu.at("gpa", default: "")).trim()
    let deg-text = if gpa != "" { deg + "; GPA: " + gpa } else { deg }

    block(breakable: false, above: 0pt, below: 0pt)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [#text(size: 10pt, weight: "bold")[#title-text]],
        [#text(size: 9.2pt, style: "italic", fill: muted)[#dates]],
      )
      #v(4.8pt, weak: true)
      #text(size: 9.5pt, style: "italic")[#deg-text]
    ]
  }
]
