import { DmaicPhaseInfo } from '../types'
import { dmaicColorById } from '@/lib/design-tokens'

export const dmaicPhases: DmaicPhaseInfo[] = [
  {
    id: 'D',
    name: 'Define',
    nameZh: '定义',
    description: '明确问题、目标、范围和客户需求。确定项目章程和团队。',
    color: dmaicColorById('D').hex,
    icon: '🎯',
    tools: ['flowchart', 'sipoc', 'affinity-diagram', 'tree-diagram', 'matrix-diagram', 'qfd', 'house-of-quality', 'kano-model', 'ctq-tree', 'voc', 'brainstorming', 'ngt', 'multivoting', 'prioritization-matrix'],
  },
  {
    id: 'M',
    name: 'Measure',
    nameZh: '测量',
    description: '收集数据，建立过程基线，量化当前绩效水平。',
    color: dmaicColorById('M').hex,
    icon: '📏',
    tools: ['check-sheet', 'control-chart', 'histogram', 'flowchart', 'run-chart', 'box-plot', 'process-capability', 'normal-probability-plot'],
  },
  {
    id: 'A',
    name: 'Analyze',
    nameZh: '分析',
    description: '分析数据找出根本原因，验证因果关系。',
    color: dmaicColorById('A').hex,
    icon: '🔍',
    tools: ['cause-effect-diagram', 'five-whys', 'pareto-chart', 'scatter-diagram', 'histogram', 'control-chart', 'fmea', 'affinity-diagram', 'interrelationship-digraph', 'matrix-diagram', 'matrix-data-analysis', 'box-plot', 'process-capability', 'regression-analysis', 'hypothesis-testing', 'anova', 'normal-probability-plot', 'multi-vari-chart', 'brainstorming'],
  },
  {
    id: 'I',
    name: 'Improve',
    nameZh: '改进',
    description: '开发和实施改进方案，验证效果。',
    color: dmaicColorById('I').hex,
    icon: '🚀',
    tools: ['pareto-chart', 'flowchart', 'fmea', 'tree-diagram', 'pdpc', 'arrow-diagram', 'poka-yoke', 'regression-analysis', 'decision-matrix', 'prioritization-matrix', 'paired-comparison', 'multivoting'],
  },
  {
    id: 'C',
    name: 'Control',
    nameZh: '控制',
    description: '建立控制系统，维持改进成果，防止回退。',
    color: dmaicColorById('C').hex,
    icon: '🛡️',
    tools: ['control-chart', 'check-sheet', 'fmea', 'pdpc', 'run-chart'],
  },
]

export default dmaicPhases
