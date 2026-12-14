import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import React from 'react'
import styles from './style.module.scss'

interface SortableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  'data-row-key': string | number
}

// antd renders the empty-table placeholder through the same row component. It
// has no key, and `useSortable` would treat it as the row being dragged.
export const SortableRow: React.FC<SortableRowProps> = (props) =>
  props['data-row-key'] === undefined ? (
    <tr {...props} />
  ) : (
    <DraggableRow {...props} />
  )

const DraggableRow: React.FC<SortableRowProps> = (props) => {
  const { setNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id: props['data-row-key'] })

  const className = [
    props.className,
    styles.sortableRow,
    isDragging ? styles.sortableRowDragging : '',
  ]
    .filter(Boolean)
    .join(' ')
  const style: React.CSSProperties = {
    ...props.style,
    transform: CSS.Translate.toString(transform),
    transition,
    ...(isDragging ? { position: 'relative', zIndex: 9999, opacity: 0.6 } : {}),
  }

  return (
    <tr
      {...props}
      className={className}
      ref={setNodeRef}
      style={style}
      {...listeners}
    />
  )
}
