import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ActionGroupOrder, getActions } from '../actions.js'
import { FeedbackGroupOrder, getFeedbacks } from '../feedbacks.js'
import { getPresets, SIMPLE_TEXT_SIZE } from '../presets.js'
import { ColorWhite } from '../utils.js'
import { getCueVariableValues, getVariables } from '../variables.js'
import { asInstance, createApi, createFakeInstance, presetVariants, type FakeInstance } from './helpers.js'

function withPlaylist() {
	const fake = createFakeInstance()
	for (const id of ['current', 'previous', 'next', '0', '1', 'AB12', '99']) fake.cues[id] = {}
	fake.cues['1'].cueName = 'Intro'
	fake.cues['AB12'].cueName = 'Outro'
	// A nameless entry, as left behind by stray updates for a deleted cue
	fake.cues['99'].toggleLoop = 1
	return fake
}

// Checks every definition is in exactly one group and sorts in group order, returning the names by id
function groupedNames(
	definitions: Record<string, false | undefined | { name: string; sortName?: string }>,
	order: readonly string[],
): Map<string, string> {
	expect([...order].sort()).toEqual(Object.keys(definitions).sort())
	expect(new Set(order).size).toBe(order.length)
	const labels = new Map(
		Object.entries(definitions).map(([id, definition]) => [
			id,
			definition ? { name: definition.name, sortName: definition.sortName ?? '' } : { name: '', sortName: '' },
		]),
	)
	expect([...labels].sort(([, a], [, b]) => a.sortName.localeCompare(b.sortName)).map(([id]) => id)).toEqual(order)
	return new Map([...labels].map(([id, { name }]) => [id, name]))
}

describe('presets', () => {
	const self = asInstance(withPlaylist())
	const { structure, presets } = getPresets(self)
	const actions = getActions(self)
	const feedbacks = getFeedbacks(self)
	const referenced = structure.flatMap((section) =>
		section.definitions.flatMap((definition) => {
			if (typeof definition === 'string') return [definition]
			return definition.type === 'simple' ? definition.presets : []
		}),
	)

	test('every preset appears in the structure exactly once', () => {
		expect([...referenced].sort()).toEqual(Object.keys(presets).sort())
	})

	test('presets only use actions and feedbacks that exist', () => {
		for (const preset of Object.values(presets).flatMap(presetVariants)) {
			for (const step of preset.steps) {
				for (const entry of [...step.down, ...step.up, ...(step.rotate_left ?? []), ...(step.rotate_right ?? [])]) {
					expect(actions, preset.name).toHaveProperty([entry.actionId])
				}
			}
			for (const feedback of preset.feedbacks) {
				expect(feedbacks, preset.name).toHaveProperty([feedback.feedbackId])
			}
		}
	})

	test('every preset follows the shared text style', () => {
		for (const preset of Object.values(presets).flatMap(presetVariants)) {
			if (preset.type !== 'simple') continue
			const { text, size, color } = preset.style

			expect(size, preset.name).toBe(SIMPLE_TEXT_SIZE)
			expect(color, preset.name).toBe(ColorWhite)
			expect(text.split('\n').length, preset.name).toBeLessThanOrEqual(3)
			// Buttons shows a text expression literally, so the simple fallback must be plain text
			expect(preset.style.textExpression, preset.name).toBeFalsy()
			expect(text, preset.name).not.toMatch(/concat\(|\\n/)
		}
	})

	test('attaches cue playback and output state feedback to status toggles only', () => {
		const feedbackOf = (id: string) => {
			const preset = presetVariants(presets[id]).find((variant) => variant.type === 'simple')
			if (preset?.type !== 'simple') throw new Error(`No simple preset ${id}`)
			return preset.feedbacks.map(({ feedbackId, options, isInverted }) => ({ feedbackId, options, isInverted }))
		}

		expect(feedbackOf('toggleLoop')).toEqual([
			{ feedbackId: 'cueLoopStatus', options: { cueID: 'current' }, isInverted: false },
			{ feedbackId: 'cueLoopStatus', options: { cueID: 'current' }, isInverted: true },
		])
		expect(feedbackOf('loopOn')).toEqual([])
		expect(feedbackOf('loopOff')).toEqual([])
		for (const id of ['videoOutputs', 'audioOutputs', 'audioCountdown']) {
			const on = { feedbackId: id, options: {}, isInverted: false }
			const off = { feedbackId: id, options: {}, isInverted: true }
			expect(feedbackOf(`${id}Active`)).toEqual([on, off])
			expect(feedbackOf(`${id}On`)).toEqual([])
			expect(feedbackOf(`${id}Off`)).toEqual([])
		}
		expect(feedbackOf('fullscreenOn')).toEqual([])
	})

	test('Cue Targets lists ready-to-use playlist cues before configurable presets', () => {
		expect(structure.map((s) => s.name)).toEqual([
			'Transport Control',
			'Cue Status',
			'Current Cue Settings',
			'Cue Targets',
			'Playlist Settings',
			'Outputs',
		])
		expect(structure[3].definitions).toMatchObject([
			{ id: 'playCueById', name: 'Play Cue by ID', presets: ['playCueID_1', 'playCueID_AB12'] },
			{ id: 'configureCueTarget', name: 'Configure a Cue Target' },
		])
		const empty = getPresets(asInstance(createFakeInstance()))
		expect(empty.structure[3]).toMatchObject({
			name: 'Cue Targets',
			definitions: [{ id: 'configureCueTarget' }],
		})
	})

	test('configurable cue presets share a blank local target between the display and action', () => {
		const section = structure.find((s) => s.id === 'cueActions')
		const group = section?.definitions.find(
			(definition) => typeof definition !== 'string' && definition.id === 'configureCueTarget',
		)
		if (!group || typeof group === 'string' || group.type !== 'simple')
			throw new Error('Missing Configure a Cue Target group')
		expect(group.description).toContain('Current Value field for cue_target')
		expect(group.presets).toHaveLength(7)
		for (const id of group.presets) {
			for (const variant of presetVariants(presets[id])) {
				expect(variant.localVariables).toEqual([
					{ variableType: 'simple', variableName: 'cue_target', startupValue: '' },
				])
				const [action] = variant.steps[0].down
				expect(Object.values(action.options)).toContainEqual({ isExpression: true, value: '$(local:cue_target)' })
				const display = JSON.stringify(variant.type === 'layered' ? variant.elements : variant.style)
				expect(display).toContain('$(local:cue_target)')
				// Only the layered variant can show a placeholder while the target is blank
				if (variant.type === 'layered') expect(display).toContain('SET TARGET')
			}
		}
	})
})

describe('feedbacks', () => {
	test('every feedback is named after its group and sorted in group order', () => {
		const names = groupedNames(getFeedbacks(asInstance(createFakeInstance())), FeedbackGroupOrder)
		expect(names.get('playStatus')).toBe('Transport - Play Status')
		expect(names.get('playingCueID')).toBe('Cue Status - Playing (by ID)')
		expect(names.get('cueGotoStatus')).toBe('Cue Settings - Goto after End Enabled')
		expect(names.get('videoOutputs')).toBe('Outputs - Video Outputs Active')
	})

	test.each(['playingCueID', 'activeCueID', 'selectedCueID'] as const)(
		'%s never matches an empty cue ID, even when the cue has none',
		async (feedbackId) => {
			const fake = createFakeInstance()
			fake.states = { playing: 'Playing', currentCueID: '', selectedCueID: '' }
			const definition = getFeedbacks(asInstance(fake))[feedbackId]
			if (!definition) throw new Error('Missing feedback definition')
			for (const cueID of ['', '-']) {
				const matched: unknown = await Reflect.apply(definition.callback, undefined, [{ options: { cueID } }])
				expect(matched, cueID).toBe(false)
			}
			fake.states = { playing: 'Playing', currentCueID: 'A1', selectedCueID: 'A1' }
			const matched: unknown = await Reflect.apply(definition.callback, undefined, [{ options: { cueID: 'a1' } }])
			expect(matched).toBe(true)
		},
	)

	test('cue setting feedbacks follow the selected cue', async () => {
		const fake = withPlaylist()
		fake.cues['1'].toggleLoop = 1
		const definition = getFeedbacks(asInstance(fake)).cueLoopStatus
		if (!definition) throw new Error('Missing feedback definition')
		const loopOn = async (cueID: string): Promise<unknown> =>
			Reflect.apply(definition.callback, undefined, [{ options: { cueID } }])

		expect(await loopOn('selected')).toBe(false)
		fake.states = { selectedCueID: '1' }
		expect(await loopOn('selected')).toBe(true)
		fake.states = { selectedCueID: 'AB12' }
		expect(await loopOn('selected')).toBe(false)
		fake.states = { selectedCueID: '-' }
		expect(await loopOn('selected')).toBe(false)
	})
})

describe('variables', () => {
	test('each playlist cue gets a name variable with its current value', () => {
		const self = asInstance(withPlaylist())

		expect(Object.keys(getVariables(self)).filter((id) => id.startsWith('cue_'))).toEqual([
			'cue_1_cueName',
			'cue_AB12_cueName',
		])
		expect(getCueVariableValues(self)).toEqual({ cue_1_cueName: 'Intro', cue_AB12_cueName: 'Outro' })
	})
})

describe('actions', () => {
	function run(actionId: string, options: Record<string, unknown>, states: FakeInstance['states'] = {}) {
		const fake = createFakeInstance()
		fake.states = states
		const self = asInstance(fake)
		self.api = createApi(fake)
		const definition = getActions(self)[actionId as keyof ReturnType<typeof getActions>]
		if (!definition) throw new Error(`No action ${actionId}`)
		void (definition.callback as (event: { options: Record<string, unknown> }) => void)({ options })
		return fake
	}

	test('every text field of an action accepts variables', () => {
		for (const [actionId, definition] of Object.entries(getActions(asInstance(createFakeInstance())))) {
			for (const option of (definition && definition.options) || []) {
				if (option.type === 'textinput') expect(option.useVariables, `${actionId}.${option.id}`).toBe(true)
			}
		}
	})

	test('scrub by percent needs a reported playhead, and stays within the cue', () => {
		expect(run('playhead', { value: 1 }).oscSend).not.toHaveBeenCalled()

		const sent = (playhead: number, value: number) =>
			(run('playhead', { value }, { playhead }).oscSend.mock.calls[0][3] as { value: unknown }[])[0].value
		expect(sent(0, 1)).toBe('0.01')
		expect(sent(0.5, -10)).toBe('0.4')
		expect(sent(0.95, 10)).toBe('1')
		expect(sent(0.05, -10)).toBe('0')
	})

	test('text fields also take numbers, as an expression can return one', () => {
		const sent = (actionId: string, options: Record<string, unknown>) =>
			run(actionId, options).oscSend.mock.calls.map(([, , address, args]) => [
				address,
				...(args as { value: unknown }[]).map((arg) => arg.value),
			])
		expect(sent('crop', { cuenumber: 'current', valueLeft: 0 })).toEqual([['/mitti/current/cropLeftAsPixels', '0']])
		expect(sent('position', { cuenumber: 'current', valueX: 120, valueY: '' })).toEqual([
			['/mitti/current/posXAsPixels', '120'],
		])
		expect(sent('playCueName', { string: 5, forceCut: false })).toEqual([['/mitti/playCueWithName', '5']])
		expect(sent('jumpCueName', { string: 5 })).toEqual([['/mitti/jumpToCueWithName', '5']])
		expect(sent('jumpCueName', { string: undefined })).toEqual([])
		expect(sent('playCueName', { string: '  ', forceCut: false })).toEqual([])
		expect(sent('loadCueName', { string: 5, forceCut: false })).toEqual([['/mitti/loadCueWithName', '5']])
	})

	test('cue actions target the conformed cue ID', () => {
		const fake = run('jump_cue', { cuenumber: 'ab12' })

		expect(fake.oscSend).toHaveBeenCalledWith('10.0.0.2', 51000, '/mitti/AB12/jump', [])
	})

	test.each([
		['cueLoop', { cuenumber: 'ab12' }, ['/mitti/AB12/toggleLoop', '/mitti/AB12/loopOn', '/mitti/AB12/loopOff']],
		[
			'cueAudio',
			{ cuenumber: 'current' },
			['/mitti/current/toggleAudio', '/mitti/current/audioOn', '/mitti/current/audioOff'],
		],
		['playlistLoop', {}, ['/mitti/toggleLoop', '/mitti/loopOn', '/mitti/loopOff']],
		['audioOutputs', {}, ['/mitti/toggleAudio', '/mitti/unmuteAudio', '/mitti/muteAudio']],
		['audioCountdown', {}, ['/mitti/toggleAudioCountdown', '/mitti/unmuteAudioCountdown', '/mitti/muteAudioCountdown']],
	])('%s sends the command for each state, and nothing for an unknown one', (actionId, options, addresses) => {
		const sent = ['toggle', 'on', 'off'].map((state) => run(actionId, { ...options, state }).oscSend.mock.calls[0][2])
		expect(sent).toEqual(addresses)
		expect(run(actionId, { ...options, state: 'sideways' }).oscSend).not.toHaveBeenCalled()
	})

	test('play cue by ID uses the cue-level play, and the master command for a force cut', () => {
		expect(run('play_cue', { cuenumber: 'ab12', forceCut: false }).oscSend).toHaveBeenCalledWith(
			'10.0.0.2',
			51000,
			'/mitti/AB12/play',
			[],
		)
		expect(run('play_cue', { cuenumber: 'ab12', forceCut: true }).oscSend).toHaveBeenCalledWith(
			'10.0.0.2',
			51000,
			'/mitti/playCueWithCueIDForceCut',
			[{ type: 's', value: 'AB12' }],
		)
	})

	test('load cue by name sends the name, with the force cut command when chosen', () => {
		for (const [forceCut, address] of [
			[false, '/mitti/loadCueWithName'],
			[true, '/mitti/loadCueWithNameForceCut'],
		] as const) {
			expect(run('loadCueName', { string: 'Opening Film', forceCut }).oscSend).toHaveBeenCalledWith(
				'10.0.0.2',
				51000,
				address,
				[{ type: 's', value: 'Opening Film' }],
			)
		}
	})

	test.each([
		['loadCueID', { cuenumber: 'ab12' }, '/mitti/AB12/load', '/mitti/AB12/loadForceCut'],
		['loadSelectedCue', {}, '/mitti/selected/load', '/mitti/selected/loadForceCut'],
		['loadNextCue', {}, '/mitti/next/load', '/mitti/next/loadForceCut'],
		['loadPrevCue', {}, '/mitti/previous/load', '/mitti/previous/loadForceCut'],
		['jump_cue', { cuenumber: 'ab12' }, '/mitti/AB12/jump', '/mitti/AB12/jumpForceCut'],
		['jump_cue', { cuenumber: 'next' }, '/mitti/next/jump', '/mitti/next/jumpForceCut'],
		['jump_prev', {}, '/mitti/previous/jump', '/mitti/previous/jumpForceCut'],
		['jump_next', {}, '/mitti/next/jump', '/mitti/next/jumpForceCut'],
		['jump_selected', {}, '/mitti/selected/jump', '/mitti/selected/jumpForceCut'],
		['play_select', {}, '/mitti/selected/play', '/mitti/playSelectedCueForceCut'],
	])('%s sends the force cut command only when chosen', (actionId, options, address, forceCutAddress) => {
		expect(run(actionId, { ...options, forceCut: false }).oscSend).toHaveBeenCalledWith('10.0.0.2', 51000, address, [])
		expect(run(actionId, { ...options, forceCut: true }).oscSend).toHaveBeenCalledWith(
			'10.0.0.2',
			51000,
			forceCutAddress,
			[],
		)
	})

	test('force cut notes the Mitti version it requires on load and jump actions only', () => {
		const noted = Object.entries(getActions(asInstance(createFakeInstance())))
			.filter(([, action]) => action && action.options.some((o) => o.id === 'forceCut' && o.tooltip?.includes('3.0.3')))
			.map(([id]) => id)
		expect(noted.sort()).toEqual(
			[
				'jump_cue',
				'jump_next',
				'jump_prev',
				'jump_selected',
				'loadCueID',
				'loadCueName',
				'loadNextCue',
				'loadPrevCue',
				'loadSelectedCue',
			].sort(),
		)
	})

	describe('cue settings without toggle commands', () => {
		function runWith(cues: Record<string, Record<string, number>>, options: Record<string, unknown>) {
			const fake = createFakeInstance()
			Object.assign(fake.cues, cues)
			fake.states.selectedCueID = '2'
			const self = asInstance(fake)
			self.api = createApi(fake)
			const definition = getActions(self).cueFlipH
			if (!definition) throw new Error('No action cueFlipH')
			void (definition.callback as (event: { options: Record<string, unknown> }) => void)({ options })
			return fake.oscSend.mock.calls.map(([, , address, args]) => [address, args])
		}

		test('on / off send 1 / 0', () => {
			expect(runWith({}, { cuenumber: 'ab12', state: 'on' })).toEqual([
				['/mitti/AB12/flipH', [{ type: 'i', value: 1 }]],
			])
			expect(runWith({}, { cuenumber: 'ab12', state: 'off' })).toEqual([
				['/mitti/AB12/flipH', [{ type: 'i', value: 0 }]],
			])
			expect(runWith({}, { cuenumber: 'ab12', state: 'sideways' })).toEqual([])
		})

		test('toggle sends the opposite of the setting Mitti reported for the cue', () => {
			expect(runWith({ current: { flipH: 1 } }, { cuenumber: 'current', state: 'toggle' })).toEqual([
				['/mitti/current/flipH', [{ type: 'i', value: 0 }]],
			])
			expect(runWith({ current: { flipH: 0 } }, { cuenumber: 'current', state: 'toggle' })).toEqual([
				['/mitti/current/flipH', [{ type: 'i', value: 1 }]],
			])
			// The selected cue is looked up by its ID
			expect(runWith({ 2: { flipH: 1 } }, { cuenumber: 'selected', state: 'toggle' })).toEqual([
				['/mitti/selected/flipH', [{ type: 'i', value: 0 }]],
			])
			// An unreported setting is off
			expect(runWith({}, { cuenumber: '3', state: 'toggle' })).toEqual([['/mitti/3/flipH', [{ type: 'i', value: 1 }]]])
		})
	})

	test('goto end sends the chosen time, and nothing for an unknown one', () => {
		expect(run('gotoEnd', { seconds: '20' }).oscSend.mock.calls[0][2]).toBe('/mitti/goto20')
		expect(run('gotoEnd', { seconds: 10 }).oscSend.mock.calls[0][2]).toBe('/mitti/goto10')
		expect(run('gotoEnd', { seconds: '15' }).oscSend).not.toHaveBeenCalled()
	})

	test('every action is named after its group and sorted in group order', () => {
		const names = groupedNames(getActions(asInstance(createFakeInstance())), ActionGroupOrder)
		expect(names.get('play')).toBe('Transport - Play')
		expect(names.get('cueLoop')).toBe('Cue Settings - Loop')
		expect(names.get('playlistLoop')).toBe('Playlist - Loop')
	})

	test.each([
		['play_cue', 'cuenumber', '/mitti/AB12/play'],
		['jump_cue', 'cuenumber', '/mitti/AB12/jump'],
		['select_cue', 'cuenumber', '/mitti/AB12/select'],
		['playCueName', 'string', '/mitti/playCueWithName'],
		['loadCueID', 'cuenumber', '/mitti/AB12/load'],
		['loadCueName', 'string', '/mitti/loadCueWithName'],
		['jumpCueName', 'string', '/mitti/jumpToCueWithName'],
	])('%s requires a nonblank cue target', (actionId, field, address) => {
		expect(run(actionId, { [field]: '' }).oscSend).not.toHaveBeenCalled()
		expect(run(actionId, { [field]: '   ' }).oscSend).not.toHaveBeenCalled()
		const value = field === 'cuenumber' ? 'ab12' : 'Opening Film'
		const fake = run(actionId, { [field]: value, forceCut: false })
		expect(fake.oscSend).toHaveBeenCalledOnce()
		expect(fake.oscSend.mock.calls[0][2]).toBe(address)
	})

	test('cue value actions send the value', () => {
		const fake = run('opacity', { cuenumber: 'current', value: 50 })

		expect(fake.oscSend).toHaveBeenCalledWith('10.0.0.2', 51000, '/mitti/current/opacityAsPercent', [
			{ type: 's', value: '50' },
		])
	})

	test('position and crop send only the fields that have a value', () => {
		const sent = (fake: ReturnType<typeof run>) => fake.oscSend.mock.calls.map(([, , address, args]) => [address, args])

		expect(sent(run('position', { cuenumber: 'ab12', valueX: '10', valueY: '' }))).toEqual([
			['/mitti/AB12/posXAsPixels', [{ type: 's', value: '10' }]],
		])
		expect(
			sent(run('crop', { cuenumber: 'current', valueLeft: '5', valueRight: '', valueTop: '0', valueBottom: '7' })),
		).toEqual([
			['/mitti/current/cropLeftAsPixels', [{ type: 's', value: '5' }]],
			['/mitti/current/cropTopAsPixels', [{ type: 's', value: '0' }]],
			['/mitti/current/cropBottomAsPixels', [{ type: 's', value: '7' }]],
		])
	})

	test('play cue at index sends an integer, or warns when out of range', () => {
		expect(run('playCueIndex', { index: 3, forceCut: false }).oscSend).toHaveBeenCalledWith(
			'10.0.0.2',
			51000,
			'/mitti/playCueAtIndex',
			[{ type: 'i', value: 3 }],
		)

		for (const index of [1000, NaN, 2.5]) {
			const invalid = run('playCueIndex', { index, forceCut: false })
			expect(invalid.oscSend, String(index)).not.toHaveBeenCalled()
			expect(invalid.log, String(index)).toHaveBeenCalledWith('warn', expect.any(String))
		}
	})

	test.each([
		['opacity', { value: 50 }],
		['scale', { value: 100 }],
		['position', { valueX: '10' }],
		['crop', { valueLeft: '5' }],
		['setGotoToCueID', { gotoCue: '2' }],
	])('%s sends nothing for a blank cue target', (actionId, options) => {
		expect(run(actionId, { ...options, cuenumber: '' }).oscSend).not.toHaveBeenCalled()
		expect(run(actionId, { ...options, cuenumber: '   ' }).oscSend).not.toHaveBeenCalled()
		const fake = run(actionId, { ...options, cuenumber: ' ab12 ' })
		expect(fake.oscSend).toHaveBeenCalledOnce()
		expect(fake.oscSend.mock.calls[0][2]).toMatch(/^\/mitti\/AB12\//)
	})

	test('set goto cue sends nothing without a goto target', () => {
		expect(run('setGotoToCueID', { cuenumber: 'current', gotoCue: ' ' }).oscSend).not.toHaveBeenCalled()
	})
})

describe('state refresh after a cue change', () => {
	const fake = createFakeInstance()
	const self = asInstance(fake)
	self.api = createApi(fake)
	const actions = getActions(self)
	const press = (actionId: keyof typeof actions, options: Record<string, unknown>) => {
		const definition = actions[actionId]
		if (!definition) throw new Error(`No action ${actionId}`)
		void (definition.callback as (event: { options: Record<string, unknown> }) => void)({ options })
	}
	const sent = () =>
		fake.oscSend.mock.calls.map(([, , address, args]) => [
			address,
			...(args as { value: unknown }[]).map((a) => a.value),
		])
	const resends = () => sent().filter(([address]) => address === '/mitti/resendOSCFeedback').length

	beforeEach(() => {
		vi.useFakeTimers()
		fake.oscSend.mockClear()
		fake.states = {}
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	test.each([
		['cueLoop', { cuenumber: 'current', state: 'toggle' }],
		['opacity', { cuenumber: 'current', value: 50 }],
		['volume', { cuenumber: 'current', value: 0 }],
	] as const)('%s asks Mitti for its state once the change settles', (actionId, options) => {
		press(actionId, options)
		expect(resends()).toBe(0)
		vi.advanceTimersByTime(150)
		expect(resends()).toBe(1)
	})

	test('a burst of presses asks once, after the last', () => {
		for (let i = 0; i < 3; i++) {
			press('cueLoop', { cuenumber: 'current', state: 'toggle' })
			vi.advanceTimersByTime(100)
		}
		expect(resends()).toBe(0)
		vi.advanceTimersByTime(50)
		expect(resends()).toBe(1)
	})

	test('quick volume and speed adjustments build on each other before Mitti reports back', () => {
		fake.states = { currentCueVolume: 0, currentCuePlaybackSpeed: 100 }
		press('adjustVolume', { value: 1 })
		press('adjustVolume', { value: 1 })
		press('adjustPlaybackSpeed', { value: 5 })
		press('adjustPlaybackSpeed', { value: 5 })
		expect(sent()).toEqual([
			['/mitti/current/volumeAsDecibels', '1'],
			['/mitti/current/volumeAsDecibels', '2'],
			['/mitti/current/playbackSpeed', '105'],
			['/mitti/current/playbackSpeed', '110'],
		])
		vi.advanceTimersByTime(150)
		expect(resends()).toBe(1)
	})

	test('actions that change nothing the module shows do not ask', () => {
		press('select_next', {})
		press('play', {})
		vi.advanceTimersByTime(150)
		expect(resends()).toBe(0)
	})
})
