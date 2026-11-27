import { loadPyodide } from "pyodide";
import {
  MAX_AST_NODES,
  MAX_COLLECTION_ITEMS,
  MAX_EXECUTION_STEPS,
  MAX_OUTPUT_CHARACTERS,
  MAX_RANGE_ITERATIONS,
  MAX_SEQUENCE_REPETITION,
  MAX_SOURCE_CHARACTERS,
  MAX_VISIBLE_TRACE_STEPS,
} from "@/lib/sandbox-limits";

interface RequestMessage {
  type: "analyze";
  id: string;
  source: string;
}

interface WorkerScope {
  addEventListener: (type: "message", listener: (event: MessageEvent<RequestMessage>) => void) => void;
  postMessage: (message: Record<string, unknown>) => void;
  location: Location;
}

const workerScope = self as unknown as WorkerScope;
const pyodideReady = loadPyodide({
  indexURL: new URL("/pyodide/", workerScope.location.origin).href,
});

const ANALYZER_SCRIPT = String.raw`
import ast
import json
import math
import sys

class SandboxLimitError(Exception):
    pass

source = _tracemitra_source
output_parts = []
steps = []
issues = []
functions = []
top_level_calls = []
imports = []
filename = "<tracemitra>"
safe_nodes = {
    ast.Module, ast.Expr, ast.Assign, ast.AnnAssign, ast.If, ast.For,
    ast.FunctionDef, ast.arguments, ast.arg, ast.Return, ast.Pass,
    ast.Break, ast.Continue, ast.Name, ast.Load, ast.Store, ast.Constant,
    ast.List, ast.Tuple, ast.Dict, ast.Set, ast.BinOp, ast.UnaryOp,
    ast.BoolOp, ast.Compare, ast.Call, ast.keyword, ast.IfExp, ast.Subscript,
    ast.Slice, ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod,
    ast.UAdd, ast.USub, ast.Not, ast.And, ast.Or, ast.Eq, ast.NotEq,
    ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn, ast.Is, ast.IsNot,
}

def fail(kind, message, explanation, suggestion, line=None, status="error"):
    return {
        "status": status,
        "issues": [{"kind": kind, "message": message, "explanation": explanation,
                    "suggestion": suggestion, "line": line}],
        "steps": steps,
        "functions": functions,
        "topLevelCalls": top_level_calls,
        "imports": imports,
        "output": "".join(output_parts)[:${MAX_OUTPUT_CHARACTERS}],
    }

if len(source) > ${MAX_SOURCE_CHARACTERS}:
    result = fail("Input limit", "This file is too large to trace safely.",
                  "The browser sandbox accepts up to ${MAX_SOURCE_CHARACTERS} characters per analysis.",
                  "Trim the example to the smallest section that reproduces the issue.", status="restricted")
else:
    try:
        tree = ast.parse(source, filename=filename, mode="exec")
    except (SyntaxError, IndentationError) as error:
        line = getattr(error, "lineno", None)
        kind = "IndentationError" if isinstance(error, IndentationError) else "SyntaxError"
        explanation = "Python expected consistent indentation for this block." if kind == "IndentationError" else "Python could not parse this statement; check punctuation, quotes, and brackets."
        suggestion = "Use four spaces for each block level and keep sibling statements aligned." if kind == "IndentationError" else "Check the highlighted line for a missing colon, bracket, comma, or closing quote."
        result = fail(kind, getattr(error, "msg", str(error)), explanation, suggestion, line)
    except Exception as error:
        result = fail(type(error).__name__, str(error), "The source could not be parsed by Python.", "Reduce the example and check for deeply nested expressions.")
    else:
        nodes = list(ast.walk(tree))
        for node in nodes:
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                names = [item.name for item in node.names] if isinstance(node, ast.Import) else [node.module or "relative import"]
                for name in names:
                    imports.append({"module": name.split(".")[0], "line": getattr(node, "lineno", 1)})
            
        function_nodes = [node for node in nodes if isinstance(node, ast.FunctionDef)]
        defined_names = {node.name for node in function_nodes}
        for node in function_nodes:
            calls = sorted({child.func.id for child in ast.walk(node)
                            if isinstance(child, ast.Call) and isinstance(child.func, ast.Name)
                            and child.func.id in defined_names})
            functions.append({"name": node.name, "line": node.lineno, "calls": calls})
        top_level_calls = sorted({child.func.id for statement in tree.body
                                  if not isinstance(statement, ast.FunctionDef)
                                  for child in ast.walk(statement)
                                  if isinstance(child, ast.Call) and isinstance(child.func, ast.Name)
                                  and child.func.id in defined_names})

        def reject(reason):
            raise SandboxLimitError(reason)

        try:
            if len(nodes) > ${MAX_AST_NODES}:
                reject("This example contains too many operations for a safe trace.")
            for node in nodes:
                if type(node) not in safe_nodes:
                    if isinstance(node, (ast.Import, ast.ImportFrom)):
                        reject("Imports are analyzed but disabled while code runs in the sandbox.")
                    if isinstance(node, ast.While):
                        reject("While loops are disabled because their run time cannot be predicted safely.")
                    if isinstance(node, (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)):
                        reject("Comprehensions are not part of the bounded tracing subset.")
                    if isinstance(node, ast.Attribute):
                        reject("Object attributes and methods are disabled in the sandbox.")
                    if isinstance(node, ast.Pow):
                        reject("Exponentiation is disabled to keep numeric work bounded.")
                    reject("This Python syntax is outside the safe tracing subset: " + type(node).__name__ + ".")
                if isinstance(node, ast.Name) and node.id.startswith("__"):
                    reject("Names beginning with double underscores are disabled in the sandbox.")
                if isinstance(node, ast.Constant):
                    if isinstance(node.value, (str, bytes)) and len(node.value) > ${MAX_COLLECTION_ITEMS}:
                        reject("A text value is larger than the safe tracing limit.")
                    if isinstance(node.value, int) and abs(node.value) > 1000000000:
                        reject("A number is larger than the safe tracing limit.")
                if isinstance(node, ast.Call):
                    if not isinstance(node.func, ast.Name):
                        reject("Only direct function calls are enabled in the sandbox.")
                    if len(node.args) > 20:
                        reject("Function calls are limited to 20 arguments.")

            def safe_range(*args):
                value = range(*args)
                if len(value) > ${MAX_RANGE_ITERATIONS}:
                    raise SandboxLimitError("range() is limited to ${MAX_RANGE_ITERATIONS} iterations per loop.")
                return value

            def safe_print(*values, sep=" ", end="\n"):
                text = sep.join(str(value) for value in values) + end
                remaining = max(0, ${MAX_OUTPUT_CHARACTERS} - sum(len(part) for part in output_parts))
                if remaining:
                    output_parts.append(text[:remaining])

            def safe_binary(operator_name, left, right):
                sequence_types = (str, bytes, list, tuple)
                if operator_name == "*":
                    if isinstance(left, sequence_types) and isinstance(right, int) and abs(right) > ${MAX_SEQUENCE_REPETITION}:
                        raise SandboxLimitError("Sequence repetition is limited to ${MAX_SEQUENCE_REPETITION} items.")
                    if isinstance(right, sequence_types) and isinstance(left, int) and abs(left) > ${MAX_SEQUENCE_REPETITION}:
                        raise SandboxLimitError("Sequence repetition is limited to ${MAX_SEQUENCE_REPETITION} items.")
                    if isinstance(left, sequence_types) and isinstance(right, int) and len(left) * abs(right) > ${MAX_COLLECTION_ITEMS}:
                        raise SandboxLimitError("Repeated text and collections are limited to ${MAX_COLLECTION_ITEMS} items.")
                    if isinstance(right, sequence_types) and isinstance(left, int) and len(right) * abs(left) > ${MAX_COLLECTION_ITEMS}:
                        raise SandboxLimitError("Repeated text and collections are limited to ${MAX_COLLECTION_ITEMS} items.")
                if operator_name == "+" and isinstance(left, sequence_types) and isinstance(right, type(left)) and len(left) + len(right) > ${MAX_COLLECTION_ITEMS}:
                    raise SandboxLimitError("Combined text and collections are limited to ${MAX_COLLECTION_ITEMS} items.")
                if operator_name == "+": value = left + right
                elif operator_name == "-": value = left - right
                elif operator_name == "*": value = left * right
                elif operator_name == "/": value = left / right
                elif operator_name == "//": value = left // right
                elif operator_name == "%": value = left % right
                else: raise SandboxLimitError("This arithmetic operation is disabled.")
                if isinstance(value, int) and abs(value) > 10 ** 30:
                    raise SandboxLimitError("Integer results are limited to 100 bits.")
                if isinstance(value, float) and not math.isfinite(value):
                    raise SandboxLimitError("Non-finite numeric results are disabled.")
                if isinstance(value, sequence_types) and len(value) > ${MAX_COLLECTION_ITEMS}:
                    raise SandboxLimitError("Text and collections are limited to ${MAX_COLLECTION_ITEMS} items.")
                return value

            class BinaryLimiter(ast.NodeTransformer):
                def visit_BinOp(self, node):
                    node = self.generic_visit(node)
                    names = {ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.Div: "/",
                             ast.FloorDiv: "//", ast.Mod: "%"}
                    operator_name = names.get(type(node.op))
                    if operator_name is None:
                        reject("This arithmetic operation is disabled.")
                    return ast.copy_location(
                        ast.Call(func=ast.Name(id="__tm_safe_binary", ctx=ast.Load()),
                                 args=[ast.Constant(operator_name), node.left, node.right], keywords=[]), node)

            tree = BinaryLimiter().visit(tree)
            ast.fix_missing_locations(tree)
            safe_builtins = {
                "abs": abs, "bool": bool, "dict": dict, "enumerate": enumerate,
                "float": float, "int": int, "len": len, "list": list,
                "max": max, "min": min, "print": safe_print, "range": safe_range,
                "round": round, "set": set, "sorted": sorted, "str": str,
                "sum": sum, "tuple": tuple, "zip": zip,
            }
            namespace = {"__builtins__": safe_builtins, "__tm_safe_binary": safe_binary}

            def summarize(value, depth=0):
                if value is None or isinstance(value, (bool, int, float)):
                    return repr(value)[:80]
                if isinstance(value, str):
                    text = repr(value[:100])
                    return text if len(value) <= 100 else text[:-1] + "…'"
                if depth >= 2:
                    return "…"
                if isinstance(value, (list, tuple, set)):
                    items = list(value)[:5]
                    shown = ", ".join(summarize(item, depth + 1) for item in items)
                    more = ", …" if len(value) > 5 else ""
                    return ("[" + shown + more + "]") if isinstance(value, list) else ("(" + shown + more + ")")
                if isinstance(value, dict):
                    pairs = list(value.items())[:4]
                    shown = ", ".join(summarize(key, depth + 1) + ": " + summarize(item, depth + 1) for key, item in pairs)
                    return "{" + shown + (", …}" if len(value) > 4 else "}")
                if callable(value):
                    return "<function>"
                return "<" + type(value).__name__ + ">"

            def snapshot(local_values):
                return {key: summarize(value) for key, value in list(local_values.items())[:20]
                        if not key.startswith("_") and not callable(value)}

            trace_count = [0]
            def trace(frame, event, arg):
                if frame.f_code.co_filename != filename:
                    return trace
                if event == "line":
                    trace_count[0] += 1
                    if trace_count[0] > ${MAX_EXECUTION_STEPS}:
                        raise SandboxLimitError("Execution exceeded the ${MAX_EXECUTION_STEPS}-step trace limit.")
                    if len(steps) < ${MAX_VISIBLE_TRACE_STEPS}:
                        line = frame.f_lineno
                        lines = source.splitlines()
                        steps.append({"line": line, "source": lines[line - 1].strip() if line <= len(lines) else "", "variables": snapshot(frame.f_locals)})
                return trace

            sys.settrace(trace)
            try:
                exec(compile(tree, filename, "exec"), namespace, namespace)
            except Exception as error:
                error_line = None
                traceback = error.__traceback__
                while traceback:
                    if traceback.tb_frame.f_code.co_filename == filename:
                        error_line = traceback.tb_lineno
                    traceback = traceback.tb_next
                kind = type(error).__name__
                if isinstance(error, SandboxLimitError):
                    result = fail("Safety limit", str(error), "This example reached a restriction designed to keep browser execution bounded.", "Simplify the example or remove the blocked construct; imports, file access, and unbounded loops are not run.", error_line, "restricted")
                else:
                    guides = {
                        "ZeroDivisionError": ("A value was divided by zero.", "Check that the denominator is non-zero before dividing; use an if guard for the zero case."),
                        "NameError": ("A name was used before Python could find a definition for it.", "Check spelling and define or pass the name before this line runs."),
                        "TypeError": ("An operation received a value of an incompatible type.", "Check the values on this line and convert them only when the input format is known."),
                        "IndexError": ("A sequence was accessed at a position outside its valid range.", "Check the index against the sequence length before reading the item."),
                    }
                    explanation, suggestion = guides.get(kind, ("Python stopped while running this line.", "Inspect the highlighted line and the variable values immediately before it."))
                    result = fail(kind, str(error), explanation, suggestion, error_line)
                    if error_line and len(steps) < ${MAX_VISIBLE_TRACE_STEPS}:
                        frame = error.__traceback__
                        while frame and frame.tb_frame.f_code.co_filename != filename:
                            frame = frame.tb_next
                        if frame:
                            local_values = snapshot(frame.tb_frame.f_locals)
                            if not steps or steps[-1]["line"] != error_line:
                                lines = source.splitlines()
                                steps.append({"line": error_line, "source": lines[error_line - 1].strip() if error_line <= len(lines) else "", "variables": local_values})
            else:
                result = {
                    "status": "clean", "issues": [], "steps": steps,
                    "functions": functions, "topLevelCalls": top_level_calls, "imports": imports,
                    "output": "".join(output_parts)[:${MAX_OUTPUT_CHARACTERS}],
                }
            finally:
                sys.settrace(None)
        except SandboxLimitError as error:
            result = fail("Safety limit", str(error), "This syntax is not available in the bounded browser tracing subset.", "Remove the restricted construct; the source will not be sent to a server or executed with file or network access.", status="restricted")
        except Exception as error:
            result = fail(type(error).__name__, str(error), "The safe interpreter could not complete this example.", "Try a smaller example using assignments, functions, conditionals, bounded for loops, and basic values.")

json.dumps(result, ensure_ascii=False)
`;

workerScope.addEventListener("message", async (event) => {
  if (event.data.type !== "analyze") return;
  try {
    const pyodide = await pyodideReady;
    pyodide.globals["set"]("_tracemitra_source", event.data.source);
    const jsonResult = await pyodide.runPythonAsync(ANALYZER_SCRIPT);
    const result = JSON.parse(String(jsonResult)) as Record<string, unknown>;
    pyodide.globals["delete"]("_tracemitra_source");
    workerScope.postMessage({ type: "result", id: event.data.id, result });
  } catch (error) {
    pyodideReady.then((pyodide) => pyodide.globals["delete"]("_tracemitra_source")).catch(() => undefined);
    workerScope.postMessage({
      type: "failure",
      id: event.data.id,
      message: error instanceof Error ? error.message : "The browser Python runtime could not complete this analysis.",
    });
  }
});

void pyodideReady.then(
  () => workerScope.postMessage({ type: "ready" }),
  (error: unknown) => workerScope.postMessage({
    type: "initialization-error",
    message: error instanceof Error ? error.message : "The browser Python runtime could not start.",
  }),
);