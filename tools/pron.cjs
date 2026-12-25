// Dumps the CMU Pronouncing Dictionary (BSD licence) to JSON for build.py
import('cmu-pronouncing-dictionary').then(m=>require('fs').writeFileSync(__dirname+'/cmu.json',JSON.stringify(m.dictionary||m.default)))
