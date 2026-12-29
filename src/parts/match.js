// A posting beside a resume (docs/app/SPEC.md, "Match"): which of the person's skills it names, and which of them the resume shows.
// Pure, and without any model: it finds what is written alike and knows nothing of what is meant.
import { strangers } from './ai.js'
import { isOn } from './resume-read.js'
import { namesSkill, placesOf, sameSkill } from './skill-use.js'

const lower = (text) => String(text || '').toLowerCase()
// What postings name, for the list of what somebody might have and has not written down. It is not complete and need not be: a
// name with a capital inside, such as "PostgreSQL", is found without it
const KNOWN = ('Agile;Airflow;Android;Angular;Ansible;Apache;Asana;AutoCAD;AWS;Azure;Bash;BigQuery;Blender;Canva;Cassandra;CI/CD;Clojure;Confluence;CSS;C++;C#;Dart;Databricks;Datadog;Dagster;dbt;Django;Docker;Elixir;Erlang;ERP;ETL;Excel;Express;Figma;Firebase;Flask;Flutter;Fortran;GAAP;GCP;GDPR;Git;Go;Gradle;Grafana;gRPC;Hadoop;Haskell;Helm;HIPAA;HTML;Illustrator;InDesign;ISO 27001;iOS;Java;Jenkins;Jira;Kafka;Kanban;Keras;Kotlin;Kubernetes;Linux;Looker;Lua;MATLAB;Marketo;NetSuite;Next.js;Nginx;Node.js;Notion;NumPy;Oracle;Pandas;PCI;Perl;Photoshop;PHP;Pinecone;PMP;Postman;Power BI;Premiere;Prometheus;Puppet;Python;PyTorch;QA;R;Rails;React;Redis;Redshift;Revit;Ruby;Rust;SaaS;Salesforce;SAP;Sass;Scala;Scrum;SEO;ServiceNow;SEM;Shopify;Sketch;Snowflake;SOC 2;Solidity;Spark;Splunk;Spring;SQL;Stripe;Svelte;Swift;Tableau;Tailwind;TDD;TensorFlow;Terraform;Tornado;Unity;Unix;UX;Vagrant;Vault;Vue;Webpack;Workday;Xcode;Zendesk;Zapier').split(';')
const ODD = /^(?!\p{Lu}+s$)(?:\p{L}*\p{Ll}\p{Lu}\p{L}*|\p{Lu}{2,}\p{Ll}\p{L}*)$/u // PostgreSQL, DevOps; but no "AI" and no "HRA"

/**
 * → { shown, off, other }: skills of the person that the posting names and the resume shows; those it does not show, as
 * { skill, at } with the entries they were used at; and what else the posting names, as words that nobody has said they know.
 */
export function matchOf(store, resume, posting, leave = []) {
  const text = String(posting || '').replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, ' ').replace(/[*#[\]_]/g, ' ')
  const all = store.list('skill').filter((rec) => namesSkill(text, store.value(rec, 'name')))
  const seen = new Set()
  const shown = []
  const off = []
  // a skill that stands in two groups is one skill: it is shown when one of them is
  for (const rec of [...all].sort((a, b) => Number(isOn(store, resume, b)) - Number(isOn(store, resume, a)))) {
    const name = lower(store.value(rec, 'name'))
    if (seen.has(name)) continue
    seen.add(name)
    if (isOn(store, resume, rec)) shown.push(rec)
    else off.push({ skill: rec, at: placesOf(store, rec.id) })
  }
  const mine = store.list('skill').map((rec) => store.value(rec, 'name'))
  const have = (name) => mine.some((one) => sameSkill(one, name))
  const skip = lower(leave.join(' '))
  const odd = strangers(text, mine.join('\n')).map((word) => word.replace(/['\u2019]s$/, '')).filter((word) => ODD.test(word) && word.length < 24)
  const named = [...KNOWN.filter((name) => namesSkill(text, name)), ...odd].filter((name, k, every) => !have(name) && !skip.includes(lower(name)) && every.findIndex((one) => sameSkill(one, name)) === k)
  const often = (name) => lower(text).split(lower(name)).length
  const other = named.sort((a, b) => often(b) - often(a)).slice(0, 20)
  return { shown, off, other }
}
