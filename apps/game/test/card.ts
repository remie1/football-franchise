/**
 * A make-believe graphics card that writes down what it is told. Every constant is its own name, every program compiles, and a
 * program has the uniforms its shaders declare, whether or not they read them.
 */
export interface Told {
  what: string;
  args: unknown[];
}
export interface Thing {
  kind: string;
  /** A program's shaders, and a shader's text. */
  text: string;
}

export function card(): { gl: WebGL2RenderingContext; told: Told[] } {
  const told: Told[] = [];
  const answers: Record<string, (...args: never[]) => unknown> = {
    shaderSource: (shader: Thing, text: string) => (shader.text = text),
    attachShader: (program: Thing, shader: Thing) => (program.text += shader.text),
    getShaderParameter: () => true,
    getProgramParameter: (program: Thing, what: string) => (what === "ACTIVE_UNIFORMS" ? uniforms(program.text).length : true),
    getActiveUniform: (program: Thing, i: number) => ({ name: uniforms(program.text)[i] }),
    getUniformLocation: (program: Thing, name: string) => ({ program, name }),
    getExtension: () => null,
    getParameter: () => 4,
  };
  const gl = new Proxy({}, {
    get: (_, name: string) => (/^[A-Z]/.test(name) ? name : (...args: never[]) => {
      told.push({ what: name, args });
      const answer = answers[name];
      if (answer !== undefined) return answer(...args);
      return name.startsWith("create") ? { kind: name.slice("create".length), text: "" } : undefined;
    }),
  });
  return { gl: gl as WebGL2RenderingContext, told };
}

/** The names of the uniforms a shader's text declares. */
export function uniforms(text: string): string[] {
  const names = [...text.matchAll(/^uniform\s+\w+\s+([^;]+);/gm)].flatMap(([, list]) => list!.split(",").map((name) => name.replace(/\[.*/, "").trim()));
  return [...new Set(names)];
}
