// Single-column, ATS-friendly. Ported from the owner's l3 onepage style.
// Data arrives only as JSON via `--input data=<file>`: user text is never evaluated as markup.

#let input = json(sys.inputs.at("data"))
#let c = input.content
#let d = input.design

#let MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
#let SPACING = (COMPACT: 0.8, REGULAR: 1.0, AIRY: 1.2)
#let gap = SPACING.at(d.density)
#let accent = rgb(d.accent)

#set document(title: c.basics.name + " — CV", author: c.basics.name)
#set page(paper: if d.pageSize == "LETTER" { "us-letter" } else { "a4" }, margin: (x: 1.25cm, y: 1.05cm))
#set text(font: "New Computer Modern", size: 9.2pt * d.fontScale, lang: "en")
#set par(justify: true, leading: 0.62em * gap)
#set list(spacing: 0.76em * gap, indent: 0.6em)
#show regex("\[\[[a-z_]+\]\]"): it => highlight(fill: rgb("#ffe08a"), it)

#let fmt-date(date) = {
  if date == "PRESENT" { return "Present" }
  if date.month == none or d.dateFormat == "YYYY" { return str(date.year) }
  if d.dateFormat == "MM/YYYY" {
    return (if date.month < 10 { "0" } else { "" }) + str(date.month) + "/" + str(date.year)
  }
  MONTHS.at(date.month - 1) + " " + str(date.year)
}
#let fmt-period(p) = if p == none { "" } else { fmt-date(p.start) + " – " + fmt-date(p.end) }
#let some(v) = v != none and v != ""

#let section-head(title) = {
  v(13pt * gap)
  text(size: 10pt * d.fontScale, weight: "bold", fill: accent)[#upper(title)]
  v(2pt)
  block(below: 4.5pt * gap, line(length: 100%, stroke: 0.4pt + gray))
}
#let entry(heading, dates) = grid(
  columns: (1fr, auto),
  align: (left, right),
  text(weight: "bold", heading),
  text(style: "italic", size: 8.5pt * d.fontScale, dates),
)
#let muted(body) = text(size: 8.5pt * d.fontScale, style: "italic", body)
#let bullets(item) = if item.bullets.len() > 0 { list(..item.bullets.map(b => b.text)) }
#let stack-of(item) = if d.showStack { item.stack.map(s => s.name) } else { () }
#let joined(parts) = parts.filter(some).join(" · ", default: "")

#let contact-link(ct) = {
  let url(v) = if v.starts-with("http") { v } else { "https://" + v }
  if ct.type == "EMAIL" { link("mailto:" + ct.value, ct.value) }
  else if ct.type == "PHONE" { ct.value }
  else if ct.type == "TELEGRAM" { link("https://t.me/" + ct.value.trim("@").split("/").last(), "Telegram") }
  else if ct.type == "LINKEDIN" { link(url(ct.value), "LinkedIn") }
  else if ct.type == "GITHUB" { link(url(ct.value), "GitHub") }
  else if ct.type in ("WEBSITE", "PORTFOLIO") { link(url(ct.value), if ct.label != none { ct.label } else { ct.value }) }
  else { ct.value }
}

#let DEFAULT_TITLES = (
  EXPERIENCE: "Experience", PROJECTS: "Projects", EDUCATION: "Education", SKILLS: "Skills",
  CERTIFICATIONS: "Certifications", LANGUAGES: "Languages", AWARDS: "Awards",
  PUBLICATIONS: "Publications", VOLUNTEERING: "Volunteering", CUSTOM: "Other",
)
#let LEVELS = (
  A1: "Beginner (A1)", A2: "Elementary (A2)", B1: "Intermediate (B1)",
  B2: "Upper-Intermediate (B2)", C1: "Advanced (C1)", C2: "Proficient (C2)", NATIVE: "Native",
)

#let render-item(type, it) = {
  if type == "EXPERIENCE" {
    entry(it.role + if some(it.organization) { " — " + it.organization }, fmt-period(it.period))
    let fmt = if it.workFormat != none { lower(it.workFormat) }
    let meta = joined((it.context, it.location, it.employmentType, fmt, ..stack-of(it)))
    if some(meta) { muted(meta) }
    bullets(it)
    v(8pt * gap)
  } else if type == "PROJECTS" {
    entry(it.name + if some(it.role) { " — " + it.role }, fmt-period(it.period))
    let meta = joined((it.context, it.url, ..stack-of(it)))
    if some(meta) { muted(meta) }
    bullets(it)
    v(6pt * gap)
  } else if type == "EDUCATION" {
    entry((it.degree, it.field).filter(some).join(" in ", default: "") + if some(it.institution) { " — " + it.institution }, fmt-period(it.period))
    if some(it.grade) { muted(it.grade) }
    bullets(it)
  } else if type == "SKILLS" {
    block(below: 5.5pt * gap)[*#it.name* — #it.skills.map(s => s.name).join(", ")]
  } else if type == "CERTIFICATIONS" {
    let when = if it.issuedOn != none { fmt-date(it.issuedOn) } else { "" }
    entry(it.name + if some(it.issuer) { " — " + it.issuer }, when)
  } else if type == "LANGUAGES" {
    [*#it.language* — #LEVELS.at(it.level) \ ]
  } else {
    entry(it.title + if some(it.subtitle) { " — " + it.subtitle }, fmt-period(it.period))
    if some(it.url) { muted(it.url) }
    bullets(it)
  }
}

#align(center)[
  #text(size: 17pt * d.fontScale, weight: "bold", c.basics.name) \
  #v(1pt) #text(size: 10pt * d.fontScale, fill: accent, c.basics.headline) \
  #v(2pt)
  #let loc = if c.basics.location != none { (c.basics.location.city, c.basics.location.country).filter(some).join(", ", default: "") } else { "" }
  #text(size: 8.5pt * d.fontScale)[
    #((if some(loc) { (loc,) } else { () }) + c.basics.contacts.map(contact-link)).join(h(5pt) + "·" + h(5pt))
  ]
]
#v(1pt) #line(length: 100%, stroke: 0.5pt + gray)

#if some(c.basics.summary) [
  #section-head("Summary")
  #c.basics.summary
]

#for s in c.sections [
  #section-head(if some(s.title) { s.title } else { DEFAULT_TITLES.at(s.type) })
  #for it in s.items { render-item(s.type, it) }
]
