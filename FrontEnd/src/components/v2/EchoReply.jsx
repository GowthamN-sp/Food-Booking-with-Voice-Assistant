import PropTypes from 'prop-types'
import { inlineParts, replyBlocks } from '../../utils/echoMarkdown'

const inline = text => inlineParts(text).map((part, index) => {
  const Tag = part.type === 'text' ? 'span' : part.type
  return <Tag key={index}>{part.text}</Tag>
})

export default function EchoReply({ content, hasMenuItems }) {
  const blocks = replyBlocks(content, hasMenuItems)
  const output = []
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]
    if (block.type === 'list') {
      const entries = []
      const key = i
      while (i < blocks.length && blocks[i].type === 'list') entries.push(<li key={i}>{inline(blocks[i++].text)}</li>)
      i--
      output.push(<ul key={key}>{entries}</ul>)
    } else output.push(<p key={i}>{block.type === 'heading' ? <strong>{inline(block.text)}</strong> : inline(block.text)}</p>)
  }
  return <div className="sv-chat-markdown">{output}</div>
}

EchoReply.propTypes = { content: PropTypes.string.isRequired, hasMenuItems: PropTypes.bool }
