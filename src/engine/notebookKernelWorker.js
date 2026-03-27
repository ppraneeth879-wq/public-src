const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.29.3/full/';

const INIT_PYTHON = `
import ast
import contextlib
import io
import traceback

__qaulium_ns__ = {"__builtins__": __builtins__}
__qaulium_execution_count__ = 0

def _qaulium_repr(value):
    if value is None:
        return (None, None)

    html = None
    html_method = getattr(value, "_repr_html_", None)
    if callable(html_method):
        try:
            html = html_method()
        except Exception:
            html = None

    try:
        text = repr(value)
    except Exception:
        text = str(value)

    return (text, html)

def _qaulium_variables():
    entries = []
    for name, value in __qaulium_ns__.items():
        if name.startswith("__"):
            continue
        try:
            value_type = type(value).__name__
        except Exception:
            value_type = "unknown"

        try:
            preview = repr(value)
        except Exception:
            preview = f"<{value_type}>"

        if len(preview) > 120:
            preview = preview[:117] + "..."

        entries.append({
            "name": name,
            "type": value_type,
            "preview": preview,
        })

    entries.sort(key=lambda item: item["name"])
    return entries

def _qaulium_run_cell(source):
    global __qaulium_execution_count__

    clean_source = source or ""
    if not clean_source.strip():
        return {
            "stdout": "",
            "stderr": "",
            "result_text": None,
            "result_html": None,
            "error": None,
            "execution_count": __qaulium_execution_count__,
            "variables": _qaulium_variables(),
        }

    __qaulium_execution_count__ += 1
    execution_count = __qaulium_execution_count__
    stdout_buffer = io.StringIO()
    stderr_buffer = io.StringIO()
    result_text = None
    result_html = None
    error = None

    try:
        module = ast.parse(clean_source, mode="exec")
        tail_expr = None
        if module.body and isinstance(module.body[-1], ast.Expr):
            tail_expr = ast.Expression(module.body.pop().value)

        with contextlib.redirect_stdout(stdout_buffer), contextlib.redirect_stderr(stderr_buffer):
            if module.body:
                exec(compile(module, "<cell>", "exec"), __qaulium_ns__, __qaulium_ns__)
            if tail_expr is not None:
                value = eval(compile(tail_expr, "<cell>", "eval"), __qaulium_ns__, __qaulium_ns__)
                result_text, result_html = _qaulium_repr(value)
    except Exception:
        error = traceback.format_exc()

    return {
        "stdout": stdout_buffer.getvalue(),
        "stderr": stderr_buffer.getvalue(),
        "result_text": result_text,
        "result_html": result_html,
        "error": error,
        "execution_count": execution_count,
        "variables": _qaulium_variables(),
    }

def _qaulium_get_variables():
    return _qaulium_variables()
`;

let pyodideReadyPromise = null;

async function ensurePyodide() {
    if (!pyodideReadyPromise) {
        pyodideReadyPromise = (async () => {
            postMessage({ type: 'status', payload: { status: 'starting' } });
            const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE_INDEX_URL}pyodide.mjs`);
            const pyodide = await loadPyodide({ indexURL: PYODIDE_INDEX_URL });
            await pyodide.runPythonAsync(INIT_PYTHON);
            postMessage({ type: 'status', payload: { status: 'idle' } });
            return pyodide;
        })();
    }

    return pyodideReadyPromise;
}

function pyProxyToJs(proxy) {
    const value = proxy?.toJs
        ? proxy.toJs({ dict_converter: Object.fromEntries })
        : proxy;

    if (proxy?.destroy) {
        proxy.destroy();
    }

    return value;
}

async function getVariables(pyodide) {
    const getter = pyodide.globals.get('_qaulium_get_variables');
    try {
        const result = getter();
        return pyProxyToJs(result);
    } finally {
        getter.destroy();
    }
}

self.onmessage = async (event) => {
    const { type, requestId, payload = {} } = event.data || {};

    try {
        if (type === 'restartKernel') {
            pyodideReadyPromise = null;
            const pyodide = await ensurePyodide();
            const variables = await getVariables(pyodide);
            postMessage({ type: 'response', requestId, payload: { variables } });
            return;
        }

        const pyodide = await ensurePyodide();

        if (type === 'init') {
            const variables = await getVariables(pyodide);
            postMessage({ type: 'response', requestId, payload: { variables } });
            return;
        }

        if (type === 'getVariables') {
            const variables = await getVariables(pyodide);
            postMessage({ type: 'response', requestId, payload: { variables } });
            return;
        }

        if (type === 'runCell') {
            postMessage({ type: 'status', payload: { status: 'busy' } });
            const runner = pyodide.globals.get('_qaulium_run_cell');
            try {
                const result = runner(payload.code ?? '');
                postMessage({ type: 'response', requestId, payload: pyProxyToJs(result) });
            } finally {
                runner.destroy();
                postMessage({ type: 'status', payload: { status: 'idle' } });
            }
        }
    } catch (error) {
        postMessage({
            type: 'error',
            requestId,
            payload: { message: error instanceof Error ? error.message : String(error) },
        });
        postMessage({ type: 'status', payload: { status: 'idle' } });
    }
};