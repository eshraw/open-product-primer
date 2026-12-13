#!/usr/bin/env node
import { buildProgram } from './program';
import pkg from '../package.json';

buildProgram(pkg.version).parse();
