import { useState } from 'react'
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  LibraryBig,
  Upload,
} from 'lucide-react'
import { algorithmRegistry } from '../core/algorithms/algorithmRegistry'
import type { AlgorithmId } from '../core/models/PolicySnapshot'
import { educationContent, complexityVariables, simulatorOverhead } from '../education/content'
import { academicReferences } from '../education/references'
import type { ReferenceId } from '../education/references'
import type { PracticalExample, StudyPoint } from '../education/types'
import { algorithmNotes } from '../utils/presentation'
import './education.css'

function AlgorithmName({ algorithm }: { algorithm: AlgorithmId }) {

  return (
    <p className="mm-hint">
      {algorithmRegistry.find((entry) => entry.id === algorithm)?.displayName}
    </p>
  )
}

function SourceLinks({ references }: { references: readonly ReferenceId[] }) {

  return (
    <p className="mm-hint mm-citations">
      Theory sources:{' '}
      {references.map((id) => (
        <a
          key={id}
          href={`#resource-${id}`}
          onClick={(event) => {
            // HashRouter owns the URL hash; keep citations within the current route.
            event.preventDefault()
            const resource = document.getElementById(`resource-${id}`)
            resource?.focus({ preventScroll: true })
            resource?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
          }}
        >
          [{academicReferences[id].citation}]
        </a>
      ))}
      <span>Data structures, bounds and variants describe OS Lab’s implementation.</span>
    </p>
  )
}

function Points({ points, ordered = false }: { points: readonly StudyPoint[]; ordered?: boolean }) {
  const List = ordered ? 'ol' : 'ul'

  return (
    <List className="mm-study-list">
      {points.map((point) => (
        <li key={point.term}>
          <strong>{point.term}.</strong> {point.text}
        </li>
      ))}
    </List>
  )
}

export function StudyNotes({ algorithm }: { algorithm: AlgorithmId }) {
  const [expanded, setExpanded] = useState(true)
  const content = educationContent[algorithm]

  return (
    <section className="panel mm-study" aria-labelledby="study-title">
      <h2 id="study-title">
        <button
          className="mm-study-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls="study-content"
          onClick={() => setExpanded(!expanded)}
        >
          <BookOpen aria-hidden="true" />
          <span>Study Notes</span>
          <ChevronDown aria-hidden="true" className={expanded ? 'mm-chevron-open' : undefined} />
        </button>
      </h2>
      <AlgorithmName algorithm={algorithm} />
      <div id="study-content" hidden={!expanded}>
        <div className="mm-education-grid">
          <div>
            <h3>Overview</h3>
            <p>{content.overview}</p>
            <h3>How It Works</h3>
            <Points points={content.steps} ordered />
          </div>
          <div>
            <h3>Replacement Rule</h3>
            <p>{content.replacement}</p>
            <h3>Data Structure</h3>
            <p>{content.structure}</p>
          </div>
        </div>
        <SourceLinks references={content.references} />
      </div>
    </section>
  )
}

function ExampleCard({
  example,
  onLoad,
}: {
  example: PracticalExample
  onLoad: (example: PracticalExample) => void
}) {
  const { configuration, expected } = example
  const reference = configuration.references
    .map((item) => `${item.operation === 'write' ? 'W' : 'R'}${item.pageId}`)
    .join(', ')

  return (
    <article className="mm-example" aria-labelledby={`example-${example.id}`}>
      <h4 id={`example-${example.id}`}>{example.title}</h4>
      <p>{example.observation}</p>
      <p className="mm-hint">
        <strong>{configuration.capacity} {configuration.capacity === 1 ? 'frame' : 'frames'}</strong> · Reference sequence · Initially empty
        {configuration.algorithm === 'nru' &&
          ` · Reset interval: ${configuration.options?.resetInterval}`}
      </p>
      <p>
        <strong>References:</strong> <code>{reference}</code>
      </p>
      <p>
        <strong>Expected:</strong> Hits: {expected.hits}; faults: {expected.faults}; replacements:{' '}
        {expected.victims.length}; write-backs: {expected.writeBacks}. Victims in order:{' '}
        {expected.victims.join(' → ') || 'none'}.
      </p>
      <button
        className="button"
        type="button"
        aria-describedby={`example-${example.id}`}
        onClick={() => onLoad(example)}
      >
        <Upload aria-hidden="true" /> Load Example
      </button>
    </article>
  )
}

export function AlgorithmInsights({
  algorithm,
  onLoadExample,
}: {
  algorithm: AlgorithmId
  onLoadExample: (example: PracticalExample) => void
}) {
  const content = educationContent[algorithm]

  return (
    <section className="panel mm-education" aria-labelledby="insights-title">
      <div className="section-heading">
        <GraduationCap aria-hidden="true" />
        <h2 id="insights-title">Algorithm Insights</h2>
      </div>
      <AlgorithmName algorithm={algorithm} />
      <h3>Time &amp; Space Complexity</h3>
      <p className="mm-hint">{complexityVariables}</p>
      <dl className="mm-complexity">
        {content.complexity.map((point) => (
          <div key={point.term}>
            <dt>{point.term}</dt>
            <dd>{point.text}</dd>
          </div>
        ))}
      </dl>
      <p className="mm-hint">{simulatorOverhead}</p>
      <div className="mm-education-grid">
        <div>
          <h3>Advantages</h3>
          <ul className="mm-study-list">
            {content.advantages.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Disadvantages</h3>
          <ul className="mm-study-list">
            {content.disadvantages.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      </div>
      <h3>Key Characteristics</h3>
      <Points points={content.characteristics} />
      <SourceLinks references={content.references} />
      <details className="mm-reading-guide">
        <summary>Reading the visualization</summary>
        <p>{algorithmNotes[algorithm].metadata}</p>
        <p className="mm-hint">
          Physical frame indexes stay fixed when list order changes. Candidate and victim labels
          show recorded decisions. Event facts describe operations in order; the full diagram
          transitions between verified before/after snapshots.
        </p>
      </details>
      <h3>Practical Examples</h3>
      <p className="mm-hint">
        Load an example to replace the current session and configuration. Then use Next Step or Run
        when ready. R means read; W means write.
      </p>
      <div className="mm-example-grid">
        {content.examples.map((example) => (
          <ExampleCard key={example.id} example={example} onLoad={onLoadExample} />
        ))}
      </div>
    </section>
  )
}

export function ResourcesReferences({ algorithm }: { algorithm: AlgorithmId }) {

  return (
    <section className="panel mm-resources" aria-labelledby="resources-title">
      <div className="section-heading">
        <LibraryBig aria-hidden="true" />
        <h2 id="resources-title">Resources &amp; References</h2>
      </div>
      <AlgorithmName algorithm={algorithm} />
      <ul className="mm-resource-list">
        {educationContent[algorithm].references.map((id) => {
          const resource = academicReferences[id]
          const Icon = resource.type === 'Textbook' ? BookOpen : GraduationCap

          return (
            <li key={id}>
              <Icon aria-hidden="true" />
              <div>
                <a
                  id={`resource-${id}`}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  [{resource.citation}] {resource.title} <ExternalLink aria-hidden="true" />
                  <span className="mm-sr-only"> (opens in a new tab)</span>
                </a>
                <p className="mm-hint">
                  {resource.author} · {resource.type} · {resource.publication}
                </p>
                <p className="mm-hint">
                  {resource.section} · {resource.access}
                </p>
                <p>{resource.description}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
