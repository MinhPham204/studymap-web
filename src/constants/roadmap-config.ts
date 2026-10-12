import { createElement } from 'react';
import type { JSX } from 'react';
import { AiOutlineGroup } from 'react-icons/ai';
import { BsTextParagraph } from 'react-icons/bs';
import { IoTextOutline } from 'react-icons/io5';
import { PiRectangleLight } from 'react-icons/pi';

export const CustomeNodeTypes = {
  RECTANGLE_TOPIC: 'rectangle topic',
  LABEL: 'label',
  LABELED_GROUP: 'labeled group',
  PARAGRAPH: 'paragraph',
  RESOURCE: 'resource',
};

export const ContentNodeTypes = new Set([CustomeNodeTypes.RECTANGLE_TOPIC]);

type NodeGroup = 'topic' | 'label' | 'paragraph';
interface NodeItem {
  type: string;
  label: string;
  img: JSX.Element;
  group: NodeGroup;
}

export const nodeRegistry: Record<string, NodeItem> = {
  RECTANGLE_TOPIC: {
    type: CustomeNodeTypes.RECTANGLE_TOPIC,
    label: 'Rectangle topic',
    img: createElement(PiRectangleLight),
    group: 'topic',
  },

  LABEL: {
    type: CustomeNodeTypes.LABEL,
    label: 'Label',
    img: createElement(IoTextOutline),
    group: 'label',
  },

  LABELED_GROUP: {
    type: CustomeNodeTypes.LABELED_GROUP,
    label: 'Labeled group',
    img: createElement(AiOutlineGroup),
    group: 'label',
  },

  PARAGRAPH: {
    type: CustomeNodeTypes.PARAGRAPH,
    label: 'Paragraph',
    img: createElement(BsTextParagraph),
    group: 'paragraph',
  },
};
