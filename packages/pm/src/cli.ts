import { buildProgram } from './program';

buildProgram()
  .parseAsync(process.argv)
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  });
