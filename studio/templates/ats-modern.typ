// Modern ATS Single-Column Resume Template (Typst + Inter)
// Left-aligned hierarchy, stacked promotion grouping, compact left-aligned skills,
// generous bullet rhythm, and ligatures disabled for exact ATS text extraction.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1e3a5f"), "#1e3a5f"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "4b5563"), "#4b5563"))
#let ink-primary = rgb("#111827")
#let ink-body = rgb("#1f2937")
#let rule-color = rgb("#cbd5e1")

#let body-font = ("Inter", "Merriweather Sans", "Liberation Sans", "DejaVu Sans")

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

#let clean-display-url(u) = {
  let s = str(u).trim()
  s = s.replace(regex("^https?://(www\\.)?"), "")
  if s.ends-with("/") { s = s.slice(0, s.len() - 1) }
  s
}

#let render-multiline(s) = {
  let parts = str(s).split("\n")
  parts.join(linebreak())
}

#set document(
  title: data.at("name", default: "Resume") + " — Resume",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: 0.6in, right: 0.6in, top: 0.5in, bottom: 0.52in),
  footer-descent: 0.16in,
  footer: context {
    if not page-marker-hide and counter(page).get().first() > 1 {
      align(center, text(size: 8.5pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)·#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: 9.5pt,
  fill: ink-body,
  lang: "en",
  hyphenate: false,
  ligatures: false,
)

#set par(
  justify: false,
  leading: 0.64em,
  spacing: 0.7em,
)

// Uppercase accented section heading with subtle divider rule
#let resume-section(title) = {
  v(14pt, weak: true)
  block(sticky: true, below: 7pt)[
    #stack(
      dir: ttb,
      spacing: 3.5pt,
      text(size: 9.4pt, weight: "bold", fill: accent, tracking: 0.09em)[#upper(title)],
      line(length: 100%, stroke: 0.75pt + rule-color),
    )
  ]
}

// Scannable bullet list with clear indentation, marker rail, and uniform vertical rhythm
#let bullet-list(items) = {
  if items.len() > 0 {
    pad(left: 0.75em)[
      #stack(
        dir: ttb,
        spacing: 5.5pt,
        ..items.map(item => block(breakable: false, above: 0pt, below: 0pt)[
          #grid(
            columns: (1.05em, 1fr),
            column-gutter: 0pt,
            align: (left + top, left + top),
            [#move(dy: 0.45pt, text(size: 8pt, fill: muted)[•])],
            [#text(size: 9.4pt, fill: ink-body)[#render-multiline(item)]],
          )
        ]),
      )
    ]
  }
}

// ==========================================
// HEADER (Left-aligned)
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()

#let loc = str(contact.at("location", default: "")).trim()
#if loc != "" {
  contact-items.push(box[#loc])
}
#let phone = str(contact.at("phone", default: "")).trim()
#if phone != "" {
  contact-items.push(box(link("tel:" + phone)[#phone]))
}
#let email = str(contact.at("email", default: "")).trim()
#if email != "" {
  contact-items.push(box(link("mailto:" + email)[#email]))
}
#let linkedin = str(contact.at("linkedin", default: "")).trim()
#if linkedin != "" {
  contact-items.push(box(link(ensure-url(linkedin))[#clean-display-url(linkedin)]))
}
#let github = str(contact.at("github", default: "")).trim()
#if github != "" {
  contact-items.push(box(link(ensure-url(github))[#clean-display-url(github)]))
}
#let website = str(contact.at("website", default: "")).trim()
#if website != "" {
  contact-items.push(box(link(ensure-url(website))[#clean-display-url(website)]))
}

#stack(
  dir: ttb,
  spacing: 5pt,
  text(size: 20.5pt, weight: "bold", fill: ink-primary, tracking: -0.02em)[#data.at("name", default: "")],
  ..if headline != "" {
    (text(size: 10.5pt, weight: "medium", fill: accent)[#headline],)
  } else { () },
  ..if not contact-hide and contact-items.len() > 0 {
    (text(size: 8.7pt, fill: muted)[#contact-items.join([#h(0.4em)·#h(0.4em)])],)
  } else { () },
)
#v(6pt)

// ==========================================
// SUMMARY
// ==========================================
#let summary = str(data.at("summary", default: "")).trim()
#if not summary-hide and summary != "" [
  #resume-section("Summary")
  #text(size: 9.5pt, fill: ink-body)[#render-multiline(summary)]
]

// ==========================================
// EXPERIENCE (Company-first stacked roles)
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
    let techs = job.at("technologies", default: ())

    if j-idx > 0 { v(15pt, weak: true) }

    let render-position(pos) = {
      let p-start = str(pos.at("startDate", default: "")).trim()
      let p-end = str(pos.at("endDate", default: "")).trim()
      let p-dates = if p-start != "" and p-end != "" { p-start + " – " + p-end } else { p-start + p-end }
      let resps = pos.at("responsibilities", default: ())

      block(sticky: true, above: 0pt, below: 5pt)[
        #grid(
          columns: (1fr, auto),
          column-gutter: 10pt,
          align: (left + bottom, right + bottom),
          [#text(size: 9.7pt, weight: "semibold", fill: accent)[#pos.at("title", default: "")]],
          [#text(size: 9pt, weight: "medium", fill: muted)[#p-dates]],
        )
      ]
      bullet-list(resps)
    }

    let company-row = grid(
      columns: (1fr, auto),
      column-gutter: 10pt,
      align: (left + bottom, right + bottom),
      [
        #text(size: 10.4pt, weight: "bold", fill: ink-primary)[#job.at("company", default: "")]
        #if not exp-hide-location and loc != "" [
          #text(size: 9.2pt, weight: "regular", fill: muted)[ — #loc]
        ]
      ],
      [
        #if not exp-hide-date and start-d != "" [
          #text(size: 9pt, weight: "medium", fill: muted)[#start-d – #end-d]
        ]
      ],
    )

    let company-block = block(sticky: true, above: 0pt, below: 7.5pt)[
      #stack(
        dir: ttb,
        spacing: 3.5pt,
        company-row,
        ..if not exp-hide-overview and overview != "" {
          (text(size: 8.9pt, fill: muted)[#render-multiline(overview)],)
        } else { () },
      )
    ]

    if positions.len() > 0 {
      let first-pos = positions.at(0)
      let first-resps = first-pos.at("responsibilities", default: ())
      if first-resps.len() <= 4 {
        block(breakable: false, above: 0pt, below: 0pt)[
          #company-block
          #render-position(first-pos)
        ]
      } else {
        company-block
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
      block(breakable: false, above: 0pt, below: 0pt)[#company-block]
    }

    if not exp-hide-tech and techs.len() > 0 {
      v(4pt)
      text(size: 8.6pt, fill: muted)[Technologies: #techs.join(", ")]
    }
  }
]

// ==========================================
// PROJECTS (Clean 2-line scannable header + airy bullets)
// ==========================================
#let visible-projects = data.at("projects", default: ()).filter(p => not p.at("hide", default: false))
#if not projects-hide and visible-projects.len() > 0 [
  #resume-section("Projects")
  #for (p-idx, proj) in visible-projects.enumerate() {
    if p-idx > 0 { v(10pt) }
    let techs = proj.at("technologies", default: ())
    let web-url = str(proj.at("url", default: "")).trim()
    let gh-url = str(proj.at("github", default: "")).trim()
    let desc = str(proj.at("description", default: "")).trim()
    let items = proj.at("items", default: ())

    let proj-links = ()
    if web-url != "" { proj-links.push(link(ensure-url(web-url))[#clean-display-url(web-url)]) }
    if gh-url != "" { proj-links.push(link(ensure-url(gh-url))[#clean-display-url(gh-url)]) }

    block(breakable: false, above: 0pt, below: 0pt)[
      #block(sticky: true, above: 0pt, below: 5pt)[
        #stack(
          dir: ttb,
          spacing: 3pt,
          grid(
            columns: (1fr, auto),
            column-gutter: 10pt,
            align: (left + top, right + top),
            [
              #text(size: 9.7pt, weight: "bold", fill: ink-primary)[#proj.at("name", default: "")]
              #if techs.len() > 0 [
                #text(size: 8.9pt, fill: muted)[ · #techs.join(", ")]
              ]
            ],
            [
              #if proj-links.len() > 0 [
                #text(size: 8.8pt, fill: accent)[#proj-links.join([ · ])]
              ]
            ],
          ),
          ..if desc != "" {
            (text(size: 9pt, fill: muted)[#render-multiline(desc)],)
          } else { () },
        )
      ]
      #bullet-list(items)
    ]
  }
]

// ==========================================
// SKILLS (Categorized lines with clear row separation)
// ==========================================
#let raw-skills = data.at("skills", default: ())
#if not skills-hide and raw-skills.len() > 0 [
  #resume-section("Skills")
  #let categories = ()
  #for sk in raw-skills {
    let cat-name = if type(sk) == dictionary { sk.at("category", default: "Other") } else { "Other" }
    let sk-name = if type(sk) == dictionary { sk.at("name", default: "") } else if type(sk) == array { sk.at(0, default: "") } else { str(sk) }
    if sk-name != "" {
      let idx = categories.position(c => c.name == cat-name)
      if idx == none {
        categories.push((name: cat-name, values: (sk-name,)))
      } else {
        categories.at(idx).values.push(sk-name)
      }
    }
  }
  #for (c-idx, c) in categories.enumerate() {
    if c-idx > 0 { v(4.5pt) }
    block(breakable: false)[
      #text(size: 9.4pt, weight: "bold", fill: ink-primary)[#c.name: ]#text(size: 9.4pt, fill: ink-body)[#c.values.join(", ")]
    ]
  }
]

// ==========================================
// EDUCATION
// ==========================================
#let visible-edu = data.at("education", default: ()).filter(e => not e.at("hide", default: false))
#if not education-hide and visible-edu.len() > 0 [
  #resume-section("Education")
  #for (e-idx, edu) in visible-edu.enumerate() {
    if e-idx > 0 { v(7pt) }
    let inst = str(edu.at("institution", default: "")).trim()
    let college = str(edu.at("college", default: "")).trim()
    let edu-loc = str(edu.at("location", default: "")).trim()
    let inst-line = if college != "" { inst + ", " + college } else { inst }
    if edu-loc != "" { inst-line = inst-line + " — " + edu-loc }

    let start-d = str(edu.at("startDate", default: "")).trim()
    let end-d = str(edu.at("endDate", default: "")).trim()
    let dates = if start-d != "" and end-d != "" { start-d + " – " + end-d } else { start-d + end-d }
    let deg = str(edu.at("degree", default: "")).trim()
    let field = str(edu.at("fieldOfStudy", default: "")).trim()
    let gpa = str(edu.at("gpa", default: "")).trim()

    let primary-deg = if deg != "" and field != "" { deg + " in " + field } else if deg != "" { deg } else { inst-line }
    if gpa != "" and deg != "" { primary-deg = primary-deg + " · GPA: " + gpa }

    block(breakable: false)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 10pt,
        align: (left + top, right + top),
        [#text(size: 9.7pt, weight: "bold", fill: ink-primary)[#primary-deg]],
        [#text(size: 9pt, weight: "medium", fill: muted)[#dates]],
      )
      #if deg != "" and inst-line != "" [
        #v(2.5pt)
        #text(size: 9.2pt, fill: rgb("#374151"))[#inst-line]
      ]
    ]
  }
]
