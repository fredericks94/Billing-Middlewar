/**
 * Formula Engine for Automated Quoting System
 * Evaluates Excel-like formulas with parameter substitution
 * Supports: {Variable}, IF(), AND(), OR(), arithmetic
 */

export interface ParameterValues {
  [key: string]: number | string | null;
}

/**
 * Parse and evaluate an Excel-like formula
 * @param formula - Formula string e.g. "{Ceilings}/{R6.0 Coverage 580s}"
 * @param params - Object with parameter values
 * @returns Evaluated numeric result
 */
export function evaluateFormula(formula: string | null | undefined, params: ParameterValues): number {
  if (!formula || typeof formula !== 'string') {
    return 0;
  }

  try {
    // Convert Excel-like formula to evaluable expression
    const pythonFormula = excelToPythonFormula(formula, params);
    
    // Safe evaluation with controlled context
    const result = safeEval(pythonFormula);
    
    return typeof result === 'number' && !isNaN(result) ? result : 0;
  } catch (error) {
    console.warn(`Formula evaluation error: ${error} | Formula: ${formula}`);
    return 0;
  }
}

/**
 * Convert Excel-like formula to evaluable JavaScript
 */
function excelToPythonFormula(formula: string, params: ParameterValues): string {
  // Handle formulas that contain "Error:" text
  if (formula.includes('Error:')) {
    return '0';
  }

  let result = formula;

  // Replace {Variable} with actual values
  result = result.replace(/\{([^}]+)\}/g, (match, varName) => {
    const value = params[varName.trim()];
    
    if (value === null || value === undefined) {
      return '0'; // Default to 0 for missing params
    }
    
    if (typeof value === 'string') {
      // Check if it's a numeric string
      const numVal = parseFloat(value.replace(',', ''));
      if (!isNaN(numVal)) {
        return String(numVal);
      }
      return `"${value}"`; // Quote strings
    }
    
    return String(value);
  });

  // Replace Excel operators with JavaScript operators
  result = result.replace(/(?<![<>!])=(?![=])/g, '==='); // = to === (but not <= >= != ==)
  result = result.replace(/<>/g, '!=='); // <> to !==

  return result;
}

/**
 * Safe evaluation of formula expressions
 * Uses Function constructor with limited scope
 */
function safeEval(expression: string): number {
  // Define Excel-like helper functions
  const IF = (condition: boolean | number | string, trueVal: number, falseVal: number): number => {
    return condition ? trueVal : falseVal;
  };

  const AND = (...args: (boolean | number | string)[]): boolean => {
    return args.every(arg => Boolean(arg));
  };

  const OR = (...args: (boolean | number | string)[]): boolean => {
    return args.some(arg => Boolean(arg));
  };

  const ROUND = (value: number, decimals: number = 0): number => {
    const multiplier = Math.pow(10, decimals);
    return Math.round(value * multiplier) / multiplier;
  };

  const CEILING = (value: number, significance: number = 1): number => {
    return Math.ceil(value / significance) * significance;
  };

  const FLOOR = (value: number, significance: number = 1): number => {
    return Math.floor(value / significance) * significance;
  };

  const MAX = (...args: number[]): number => Math.max(...args);
  const MIN = (...args: number[]): number => Math.min(...args);

  try {
    // Create a function with limited scope
    const evalFunc = new Function(
      'IF', 'AND', 'OR', 'ROUND', 'CEILING', 'FLOOR', 'MAX', 'MIN',
      `return (${expression});`
    );
    
    return evalFunc(IF, AND, OR, ROUND, CEILING, FLOOR, MAX, MIN);
  } catch (error) {
    console.warn(`Safe eval error: ${error} | Expression: ${expression}`);
    return 0;
  }
}

/**
 * Extract parameter names from a formula
 * @param formula - Formula string
 * @returns Array of parameter names referenced in the formula
 */
export function extractParameterNames(formula: string | null | undefined): string[] {
  if (!formula) return [];
  
  const matches = formula.match(/\{([^}]+)\}/g);
  if (!matches) return [];
  
  return matches.map(match => match.slice(1, -1).trim());
}

/**
 * Build a dependency graph for parameter formulas
 * Used for topological sorting to evaluate in correct order
 */
export function buildDependencyGraph(
  parameters: Array<{ name: string; formula?: string | null }>
): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  
  for (const param of parameters) {
    const deps = extractParameterNames(param.formula);
    graph.set(param.name, deps);
  }
  
  return graph;
}

/**
 * Topological sort of parameters for correct evaluation order
 * @param graph - Dependency graph
 * @returns Sorted parameter names (dependencies first)
 */
export function topologicalSort(graph: Map<string, string[]>): string[] {
  const visited = new Set<string>();
  const result: string[] = [];
  const visiting = new Set<string>(); // For cycle detection
  
  function visit(node: string) {
    if (visited.has(node)) return;
    if (visiting.has(node)) {
      console.warn(`Circular dependency detected for: ${node}`);
      return; // Skip circular dependencies
    }
    
    visiting.add(node);
    const deps = graph.get(node) || [];
    
    for (const dep of deps) {
      if (graph.has(dep)) {
        visit(dep);
      }
    }
    
    visiting.delete(node);
    visited.add(node);
    result.push(node);
  }
  
  for (const node of graph.keys()) {
    visit(node);
  }
  
  return result;
}

/**
 * Evaluate all parameters including derived ones
 * @param baseParams - User-provided parameter values
 * @param parameterDefs - All parameter definitions including formulas
 * @returns Complete parameter values including calculated ones
 */
export function evaluateAllParameters(
  baseParams: ParameterValues,
  parameterDefs: Array<{ name: string; formula?: string | null; type?: string }>
): ParameterValues {
  // Start with base params
  const result: ParameterValues = { ...baseParams };
  
  // Build dependency graph for formula parameters
  const formulaParams = parameterDefs.filter(p => p.type === 'formula' || p.formula);
  const graph = buildDependencyGraph(formulaParams);
  
  // Get evaluation order
  const sortedParams = topologicalSort(graph);
  
  // Evaluate in order
  for (const paramName of sortedParams) {
    const paramDef = parameterDefs.find(p => p.name === paramName);
    if (paramDef?.formula) {
      result[paramName] = evaluateFormula(paramDef.formula, result);
    }
  }
  
  return result;
}

/**
 * Calculate line item quantity from formula
 */
export function calculateQuantity(
  formula: string | null | undefined,
  params: ParameterValues
): number {
  const qty = evaluateFormula(formula, params);
  return Math.max(0, qty); // Quantities should not be negative
}

/**
 * Format a number as currency (AUD)
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Calculate quote totals
 */
export interface QuoteTotals {
  subtotal: number;
  gst: number;
  total: number;
}

export function calculateQuoteTotals(
  lineItems: Array<{ amount: number; isTaxable?: boolean | null }>,
  gstRate: number = 0.10
): QuoteTotals {
  const subtotal = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  
  // GST only on taxable items
  const taxableAmount = lineItems
    .filter(item => item.isTaxable !== false)
    .reduce((sum, item) => sum + (item.amount || 0), 0);
  
  const gst = taxableAmount * gstRate;
  const total = subtotal + gst;
  
  return { subtotal, gst, total };
}
