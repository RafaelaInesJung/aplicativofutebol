import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Modal, Platform, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';
import { useTheme } from '../../context/ThemeContext';

type Player = {
    user_id: string;
    full_name: string;
    level: number;
    team: 'A' | 'B' | null;
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
    overall: number;
    is_substitute: boolean;
};

export default function GameLobbyScreen() {
    const { id } = useLocalSearchParams();
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [players, setPlayers] = useState<Player[]>([]);
    const [matchSport, setMatchSport] = useState<string | null>(null);
    const [matchDetails, setMatchDetails] = useState<{ location: string, scheduled_at: string, group_id: string } | null>(null);
    const [matchStatus, setMatchStatus] = useState<string>('open');
    const [isPast, setIsPast] = useState(false);
    const { theme, colors } = useTheme();
    const isWeb = Platform.OS === 'web';
    const { width } = useWindowDimensions();

    const teamA = players.filter(p => p.team === 'A');
    const teamB = players.filter(p => p.team === 'B');
    const unassigned = players.filter(p => !p.team);

    const checkAuthError = async (error: any) => {
        if (error?.message?.includes('Refresh Token') || error?.message?.includes('Not Found') || error?.code === 'PGRST301') {
            await supabase.auth.signOut();
            router.replace('/');
            return true;
        }
        return false;
    };

    useEffect(() => {
        if (id) fetchMatchData();
    }, [id]);

    const fetchMatchData = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();

            const { data, error } = await supabase
                .from('match_players')
                .select(`
                    user_id,
                    team,
                    is_substitute,
                    profiles (
                        full_name,
                        avatar_url,
                        level,
                        pace, shooting, passing, dribbling, defending, physical
                    )
                `)
                .eq('match_id', id)
                .eq('status', 'confirmed');

            if (error) throw error;

            const { data: matchData, error: matchError } = await supabase
                .from('matches')
                .select('sport, location, scheduled_at, group_id, status')
                .eq('id', id)
                .single();

            if (!matchError && matchData) {
                setMatchSport(matchData.sport);
                setMatchStatus(matchData.status);
                setIsPast(new Date(matchData.scheduled_at) < new Date());
                setMatchDetails({
                    location: matchData.location,
                    scheduled_at: matchData.scheduled_at,
                    group_id: matchData.group_id
                });

                if (user) {
                    const { data: memberData } = await supabase
                        .from('group_members')
                        .select('role')
                        .eq('group_id', matchData.group_id)
                        .eq('user_id', user.id)
                        .single();

                    if (memberData && (memberData.role === 'owner' || memberData.role === 'admin' || memberData.role === 'captain')) {
                        setIsAdmin(true);
                    }
                }
            }

            const formatted: Player[] = data.map((item: any) => {
                const p = item.profiles;
                const overall = Math.round((p.pace + p.shooting + p.passing + p.dribbling + p.defending + p.physical) / 6);
                return {
                    user_id: item.user_id,
                    full_name: p.full_name,
                    level: p.level,
                    team: item.team as 'A' | 'B' | null,
                    is_substitute: item.is_substitute || false,
                    pace: p.pace,
                    shooting: p.shooting,
                    passing: p.passing,
                    dribbling: p.dribbling,
                    defending: p.defending,
                    physical: p.physical,
                    overall: overall
                };
            });

            setPlayers(formatted);

        } catch (error: any) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateTeams = () => {
        const sportLimits: Record<string, number> = {
            'Futsal': 5,
            'Fut 7': 7,
            'Futebol': 11
        };
        const limit = sportLimits[matchSport || 'Futsal'] || 5;
        const targetTotal = limit * 2;

        if (players.length > targetTotal) {
            if (isWeb) {
                const choice = window.confirm(`O ${matchSport} comporta ${targetTotal} jogadores. Deseja montar com RESERVAS?`);
                if (choice) performGeneration(true);
                else {
                    const allStarters = window.confirm("Montar com TODOS como TITULARES?");
                    if (allStarters) performGeneration(false);
                }
                return;
            }
            Alert.alert('Muitos Jogadores', `Deseja montar com reservas?`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Com Reservas', onPress: () => performGeneration(true) },
                { text: 'Todos Titulares', onPress: () => performGeneration(false) }
            ]);
        } else {
            performGeneration(false);
        }
    };

    const performGeneration = (withReserves: boolean) => {
        const sportLimits: Record<string, number> = {
            'Futsal': 5,
            'Fut 7': 7,
            'Futebol': 11
        };
        const limit = sportLimits[matchSport || 'Futsal'] || 5;

        const sortedPlayers = [...players].sort((a, b) => b.overall - a.overall);
        const newPlayersState = players.map(p => ({ ...p, team: null as 'A' | 'B' | null, is_substitute: false }));

        let teamA: Player[] = [];
        let teamB: Player[] = [];

        let starters = sortedPlayers;
        let reserves: Player[] = [];

        if (withReserves && sortedPlayers.length > limit * 2) {
            starters = sortedPlayers.slice(0, limit * 2);
            reserves = sortedPlayers.slice(limit * 2);
        }

        const balanceList = (list: Player[], currentTeamA: Player[], currentTeamB: Player[], markAsSub: boolean) => {
            list.forEach(p => {
                const sumA = currentTeamA.reduce((s, pl) => s + pl.overall, 0);
                const sumB = currentTeamB.reduce((s, pl) => s + pl.overall, 0);
                const player = { ...p, is_substitute: markAsSub };

                if (currentTeamA.length < currentTeamB.length) currentTeamA.push(player);
                else if (currentTeamB.length < currentTeamA.length) currentTeamB.push(player);
                else {
                    if (sumA <= sumB) currentTeamA.push(player);
                    else currentTeamB.push(player);
                }
            });
        };

        balanceList(starters, teamA, teamB, false);
        balanceList(reserves, teamA, teamB, true);

        const finalPlayers = newPlayersState.map(p => {
            const inA = teamA.find(ta => ta.user_id === p.user_id);
            if (inA) return { ...p, team: 'A' as const, is_substitute: inA.is_substitute };
            const inB = teamB.find(tb => tb.user_id === p.user_id);
            if (inB) return { ...p, team: 'B' as const, is_substitute: inB.is_substitute };
            return p;
        });

        setPlayers(finalPlayers);
        // saveTeams(finalPlayers); // Removed: Save only on Start Match
    };

    const movePlayer = (userId: string, targetTeam: 'A' | 'B' | null) => {
        if (!isAdmin) return;
        const newPlayers = players.map(p => {
            if (p.user_id === userId) {
                return { ...p, team: targetTeam, is_substitute: false };
            }
            return p;
        });
        setPlayers(newPlayers);
        // updatePlayerTeamDb(userId, targetTeam, false); // Removed: Save only on Start Match
    };

    const updatePlayerTeamDb = async (userId: string, team: string | null, isSubstitute: boolean) => {
        const { error } = await supabase
            .from('match_players')
            .update({ team, is_substitute: isSubstitute })
            .eq('match_id', id)
            .eq('user_id', userId);
        if (error) console.error('Error updating player team:', error);
    };

    const saveTeams = async (currentPlayers: Player[], matchId: string) => {
        setLoading(true);
        try {
            await Promise.all(currentPlayers.map(p =>
                supabase
                    .from('match_players')
                    .update({ team: p.team, is_substitute: p.is_substitute })
                    .eq('match_id', matchId)
                    .eq('user_id', p.user_id)
            ));
        } catch (err) {
            console.error('Error saving teams:', err);
            throw err;
        } finally {
            setLoading(false);
        }
    };

    const calculateTeamStrength = (team: Player[]) => {
        if (team.length === 0) return 0;
        const sum = team.reduce((acc, p) => acc + p.overall, 0);
        return Math.round(sum / team.length);
    };

    const handleDeleteMatch = async () => {
        const confirmDelete = () => {
            const msg = 'Tem certeza que deseja EXCLUIR esta partida? Todos os jogadores confirmados serão avisados.';
            if (Platform.OS === 'web') return window.confirm(msg);
            return new Promise((resolve) => {
                Alert.alert('Excluir Partida', msg, [
                    { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                    { text: 'EXCLUIR', style: 'destructive', onPress: () => resolve(true) }
                ]);
            });
        };

        if (!(await confirmDelete())) return;

        setLoading(true);
        try {
            // 1. Get all participants to notify them
            const participantsToNotify = players.filter(p => p.user_id !== (currentUser?.id || ''));

            // 2. Delete players and match (Supabase handles players if cascade is on, but we'll do it manually to be safe)
            const { error: playersError } = await supabase
                .from('match_players')
                .delete()
                .eq('match_id', id);

            if (playersError) throw playersError;

            const { error: matchError } = await supabase
                .from('matches')
                .delete()
                .eq('id', id);

            if (matchError) throw matchError;

            // 3. Send notifications to all participants
            if (participantsToNotify.length > 0) {
                const notifications = participantsToNotify.map(p => ({
                    user_id: p.user_id,
                    title: 'Partida Cancelada',
                    message: `A partida programada para ${matchDetails?.location || 'Arena'} em ${new Date(matchDetails?.scheduled_at || '').toLocaleDateString('pt-BR')} foi excluída pelo capitão.`
                }));

                const { error: notifError } = await supabase
                    .from('notifications')
                    .insert(notifications);

                if (notifError) console.error('Error sending notifications:', notifError);
            }

            Alert.alert('Sucesso', 'Partida excluída e jogadores notificados.');
            if (router.canGoBack()) router.back();
            else router.replace('/dashboard');

        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível excluir a partida: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const [currentUser, setCurrentUser] = useState<any>(null);
    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => setCurrentUser(data.user));
    }, []);

    const handleStartMatch = async () => {
        // Validate if teams are generated (simple check: are there players in Team A or B?)
        const totalAssigned = players.filter(p => p.team).length;
        if (totalAssigned === 0) {
            Alert.alert('Times Vazios', 'Por favor, gere os times ou mova jogadores antes de iniciar.');
            return;
        }

        const confirmStart = () => {
            if (Platform.OS === 'web') return window.confirm("Deseja oficializar os times e INICIAR a partida?");
            return new Promise(resolve => {
                Alert.alert('Iniciar Partida', 'Isso irá salvar os times e marcar a partida como iniciada. Deseja continuar?', [
                    { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                    { text: 'INICIAR', onPress: () => resolve(true) }
                ]);
            });
        };

        if (!(await confirmStart())) return;

        const matchId = Array.isArray(id) ? id[0] : id;

        setLoading(true);
        try {
            // 1. Save all Teams (Bulk Update)
            await saveTeams(players, matchId);

            // 2. Update Match Status
            const { error } = await supabase
                .from('matches')
                .update({ status: 'finished' })
                .eq('id', matchId);

            if (error) throw error;

            Alert.alert('Partida Iniciada!', 'Os times foram salvos com sucesso.');

            // Navigate back to Team Screen
            if (matchDetails?.group_id) {
                router.replace(`/team/${matchDetails.group_id}`);
            } else {
                router.replace('/dashboard');
            }
        } catch (error: any) {
            console.error('Start match error:', error);
            Alert.alert('Erro', 'Falha ao iniciar partida: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAddBots = async () => {
        setLoading(true);
        try {
            const { error } = await supabase.rpc('seed_dummy_players', {
                target_match_id: id,
                target_group_id: matchDetails?.group_id,
                quantity: 25
            });

            if (error) throw error;

            Alert.alert('Sucesso', '25 Bots adicionados! Recarregando...');
            fetchMatchData();
        } catch (error: any) {
            Alert.alert('Erro', error.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color={Colors.brand.gold} style={{ marginTop: 50 }} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="LOBBY DA PARTIDA"
                    showBack={true}
                    showLogout={true}
                />

                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>

                        {/* Premium Glass Header */}
                        <View style={styles.glassHeader}>
                            <View style={styles.headerBackgroundShape} />
                            <View style={styles.headerContent}>
                                <View style={styles.headerTopRow}>
                                    <View style={styles.sportBadge}>
                                        <Text style={styles.sportBadgeText}>{matchSport?.toUpperCase() || 'LOBBY'}</Text>
                                    </View>
                                    {isAdmin && !isPast && (
                                        <View style={{ gap: 8, flexDirection: 'row' }}>
                                            <Pressable style={[styles.premiumAiButton, { backgroundColor: '#22c55e' }]} onPress={handleAddBots}>
                                                <Text style={styles.premiumAiButtonText}>🧪 +BOTS</Text>
                                            </Pressable>
                                            <Pressable style={styles.premiumAiButton} onPress={handleGenerateTeams}>
                                                <Text style={styles.premiumAiButtonText}>🤖 IA GEAR</Text>
                                            </Pressable>
                                        </View>
                                    )}
                                </View>

                                <Text style={styles.headerTitle} numberOfLines={1}>
                                    {matchDetails?.location || 'Arena Principal'}
                                </Text>

                                <View style={styles.headerInfoRow}>
                                    <View style={styles.headerInfoItem}>
                                        <Text style={styles.headerInfoLabel}>DATA</Text>
                                        <Text style={styles.headerInfoValue}>
                                            {matchDetails?.scheduled_at ? new Date(matchDetails.scheduled_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '--/--'}
                                        </Text>
                                    </View>
                                    <View style={styles.headerInfoDivider} />
                                    <View style={styles.headerInfoItem}>
                                        <Text style={styles.headerInfoLabel}>HORA</Text>
                                        <Text style={styles.headerInfoValue}>
                                            {matchDetails?.scheduled_at ? new Date(matchDetails.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                                        </Text>
                                    </View>
                                    <View style={styles.headerInfoDivider} />
                                    <View style={styles.headerInfoItem}>
                                        <Text style={styles.headerInfoLabel}>CONFIRMADOS</Text>
                                        <Text style={styles.headerInfoValue}>{players.length}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        {/* Unassigned Pool */}
                        {unassigned.length > 0 && (
                            <View style={styles.poolSection}>
                                <View style={styles.sectionHeader}>
                                    <Text style={[styles.sectionTitle, { color: colors.text }]}>CONVOCADOS</Text>
                                    <Text style={styles.sectionSubtitle}>{unassigned.length} jogadores aguardando</Text>
                                </View>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.poolGrid}>
                                    {unassigned.map(p => (
                                        <Pressable
                                            key={p.user_id}
                                            style={styles.poolPlayerCard}
                                            onPress={() => isAdmin && movePlayer(p.user_id, 'A')}
                                            disabled={!isAdmin}
                                        >
                                            <View style={styles.poolPlayerAvatar}>
                                                <Text style={styles.poolAvatarText}>{p.full_name.charAt(0)}</Text>
                                                <View style={styles.poolOverallBadge}>
                                                    <Text style={styles.poolOverallText}>{p.overall}</Text>
                                                </View>
                                            </View>
                                            <Text style={[styles.poolPlayerName, { color: colors.subText }]} numberOfLines={1}>{p.full_name.split(' ')[0]}</Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        <View style={isWeb && width > 800 ? styles.webTeamsGrid : styles.mobileTeamsGrid}>

                            {/* Team A */}
                            <View style={styles.teamGlassBox}>
                                <View style={[styles.teamGlassHeader, { backgroundColor: 'rgba(255, 215, 0, 0.08)' }]}>
                                    <View>
                                        <Text style={[styles.teamLabel, { color: Colors.brand.gold }]}>TIME A</Text>
                                        <Text style={styles.teamStatus}>TITULARES</Text>
                                    </View>
                                    <View style={styles.teamStats}>
                                        <Text style={styles.teamPower}>{calculateTeamStrength(teamA)}</Text>
                                        <Text style={styles.teamPowerLabel}>POWER</Text>
                                    </View>
                                </View>
                                <View style={styles.teamPlayerList}>
                                    {teamA.filter(p => !p.is_substitute).map(p => (
                                        <ModernPlayerCard
                                            key={p.user_id}
                                            player={p}
                                            accentColor={Colors.brand.gold}
                                            onMove={() => !isPast && movePlayer(p.user_id, 'B')}
                                            onRemove={() => !isPast && movePlayer(p.user_id, null)}
                                            isAdmin={isAdmin && !isPast}
                                        />
                                    ))}

                                    {teamA.some(p => p.is_substitute) && (
                                        <View style={styles.reservesHeader}>
                                            <View style={styles.reservesLine} />
                                            <Text style={styles.reservesTitle}>RESERVAS</Text>
                                            <View style={styles.reservesLine} />
                                        </View>
                                    )}

                                    {teamA.filter(p => p.is_substitute).map(p => (
                                        <ModernPlayerCard
                                            key={p.user_id}
                                            player={p}
                                            accentColor={Colors.brand.gold}
                                            onMove={() => !isPast && movePlayer(p.user_id, 'B')}
                                            onRemove={() => !isPast && movePlayer(p.user_id, null)}
                                            isAdmin={isAdmin && !isPast}
                                            isReserve={true}
                                        />
                                    ))}
                                    {teamA.length === 0 && <Text style={styles.emptyTeamMsg}>Escalando...</Text>}
                                </View>
                            </View>

                            {/* Team B */}
                            <View style={styles.teamGlassBox}>
                                <View style={[styles.teamGlassHeader, { backgroundColor: 'rgba(147, 51, 234, 0.08)' }]}>
                                    <View>
                                        <Text style={[styles.teamLabel, { color: Colors.brand.purple }]}>TIME B</Text>
                                        <Text style={styles.teamStatus}>DESAFIANTES</Text>
                                    </View>
                                    <View style={styles.teamStats}>
                                        <Text style={styles.teamPower}>{calculateTeamStrength(teamB)}</Text>
                                        <Text style={styles.teamPowerLabel}>POWER</Text>
                                    </View>
                                </View>
                                <View style={styles.teamPlayerList}>
                                    {teamB.filter(p => !p.is_substitute).map(p => (
                                        <ModernPlayerCard
                                            key={p.user_id}
                                            player={p}
                                            accentColor={Colors.brand.purple}
                                            onMove={() => !isPast && movePlayer(p.user_id, 'A')}
                                            onRemove={() => !isPast && movePlayer(p.user_id, null)}
                                            isAdmin={isAdmin && !isPast}
                                        />
                                    ))}

                                    {teamB.some(p => p.is_substitute) && (
                                        <View style={styles.reservesHeader}>
                                            <View style={styles.reservesLine} />
                                            <Text style={styles.reservesTitle}>RESERVAS</Text>
                                            <View style={styles.reservesLine} />
                                        </View>
                                    )}

                                    {teamB.filter(p => p.is_substitute).map(p => (
                                        <ModernPlayerCard
                                            key={p.user_id}
                                            player={p}
                                            accentColor={Colors.brand.purple}
                                            onMove={() => !isPast && movePlayer(p.user_id, 'A')}
                                            onRemove={() => !isPast && movePlayer(p.user_id, null)}
                                            isAdmin={isAdmin && !isPast}
                                            isReserve={true}
                                        />
                                    ))}
                                    {teamB.length === 0 && <Text style={styles.emptyTeamMsg}>Escalando...</Text>}
                                </View>
                            </View>

                        </View>

                    </ScrollView>

                    {isAdmin && !isPast && (
                        <View style={styles.modernFooter}>
                            <View style={styles.footerButtonRow}>
                                <Pressable
                                    style={[styles.smallActionBtn, { borderColor: '#ef4444' }]}
                                    onPress={handleDeleteMatch}
                                >
                                    <Text style={[styles.smallActionBtnText, { color: '#ef4444' }]}>EXCLUIR</Text>
                                </Pressable>
                                <Pressable style={styles.primaryActionBtn} onPress={handleStartMatch}>
                                    <Text style={styles.primaryActionBtnText}>
                                        {matchStatus === 'finished' ? 'ATUALIZAR TIMES' : 'INICIAR PARTIDA'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    )}
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

function ModernPlayerCard({ player, accentColor, onMove, onRemove, isAdmin, isReserve }: any) {
    return (
        <View style={[styles.modernCard, isReserve && { opacity: 0.7, transform: [{ scale: 0.98 }] }]}>
            <View style={[styles.cardAccent, { backgroundColor: accentColor }]} />
            <View style={styles.cardContent}>
                <View style={styles.cardLeft}>
                    <View style={[styles.cardOverall, { borderColor: accentColor }]}>
                        <Text style={styles.cardOverallValue}>{player.overall}</Text>
                    </View>
                    <View>
                        <Text style={styles.cardName} numberOfLines={1}>{player.full_name}</Text>
                        <Text style={styles.cardInfo}>LVL {player.level} • {player.is_substitute ? 'RESERVA' : 'TITULAR'}</Text>
                    </View>
                </View>
                {isAdmin && (
                    <View style={styles.cardActions}>
                        <Pressable style={styles.iconBtn} onPress={onMove}>
                            <Text style={styles.iconBtnText}>⇄</Text>
                        </Pressable>
                        <Pressable style={[styles.iconBtn, { marginLeft: 8 }]} onPress={onRemove}>
                            <Text style={[styles.iconBtnText, { color: '#ef4444' }]}>✕</Text>
                        </Pressable>
                    </View>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 16,
        paddingBottom: 120,
        maxWidth: 1200,
        width: '100%',
        alignSelf: 'center',
    },
    glassHeader: {
        backgroundColor: '#1E1B4B',
        borderRadius: 28,
        padding: 24,
        marginBottom: 32,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    headerBackgroundShape: {
        position: 'absolute',
        top: -50,
        right: -50,
        width: 150,
        height: 150,
        borderRadius: 75,
        backgroundColor: Colors.brand.gold,
        opacity: 0.1,
    },
    headerContent: {
        zIndex: 1,
    },
    headerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    sportBadge: {
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    sportBadgeText: {
        color: '#fff',
        fontWeight: '900',
        fontSize: 10,
        letterSpacing: 1.5,
    },
    premiumAiButton: {
        backgroundColor: Colors.brand.gold,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
    },
    premiumAiButtonText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 12,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '900',
        marginBottom: 24,
        letterSpacing: -0.5,
    },
    headerInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.2)',
        borderRadius: 20,
        padding: 16,
    },
    headerInfoItem: {
        flex: 1,
        alignItems: 'center',
    },
    headerInfoLabel: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 9,
        fontWeight: '800',
        marginBottom: 4,
        letterSpacing: 1,
    },
    headerInfoValue: {
        color: '#fff',
        fontSize: 15,
        fontWeight: 'bold',
    },
    headerInfoDivider: {
        width: 1,
        height: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    poolSection: {
        marginBottom: 32,
    },
    sectionHeader: {
        marginBottom: 16,
        paddingHorizontal: 4,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    sectionSubtitle: {
        color: '#64748b',
        fontSize: 12,
        fontWeight: '600',
    },
    poolGrid: {
        gap: 16,
        paddingRight: 20,
    },
    poolPlayerCard: {
        alignItems: 'center',
        width: 80,
    },
    poolPlayerAvatar: {
        width: 60,
        height: 60,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    poolAvatarText: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '900',
        opacity: 0.8,
    },
    poolOverallBadge: {
        position: 'absolute',
        bottom: -4,
        right: -4,
        backgroundColor: Colors.brand.gold,
        width: 24,
        height: 24,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#0f172a',
    },
    poolOverallText: {
        color: '#000',
        fontSize: 10,
        fontWeight: '900',
    },
    poolPlayerName: {
        fontSize: 11,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    webTeamsGrid: {
        flexDirection: 'row',
        gap: 24,
    },
    mobileTeamsGrid: {
        gap: 24,
    },
    teamGlassBox: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.03)',
        borderRadius: 32,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    teamGlassHeader: {
        padding: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    teamLabel: {
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 2,
    },
    teamStatus: {
        color: '#64748b',
        fontSize: 10,
        fontWeight: '800',
        marginTop: 2,
        letterSpacing: 1,
    },
    teamStats: {
        alignItems: 'flex-end',
    },
    teamPower: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '900',
    },
    teamPowerLabel: {
        color: '#64748b',
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    teamPlayerList: {
        padding: 16,
        gap: 12,
    },
    emptyTeamMsg: {
        color: '#334155',
        textAlign: 'center',
        paddingVertical: 40,
        fontSize: 13,
        fontWeight: '600',
        fontStyle: 'italic',
    },
    modernCard: {
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 16,
        flexDirection: 'row',
        height: 64,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.03)',
    },
    cardAccent: {
        width: 4,
    },
    cardContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        justifyContent: 'space-between',
    },
    cardLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    cardOverall: {
        width: 36,
        height: 36,
        borderRadius: 10,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
        backgroundColor: 'rgba(0,0,0,0.2)',
    },
    cardOverallValue: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '900',
    },
    cardName: {
        color: '#fff',
        fontSize: 14,
        fontWeight: 'bold',
    },
    cardInfo: {
        color: '#64748b',
        fontSize: 10,
        fontWeight: 'bold',
        marginTop: 1,
    },
    cardActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconBtn: {
        width: 32,
        height: 32,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconBtnText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: 'bold',
    },
    modernFooter: {
        paddingHorizontal: 20,
        paddingVertical: 16,
        paddingBottom: Platform.OS === 'ios' ? 40 : 16,
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
    },
    footerButtonRow: {
        flexDirection: 'row',
        gap: 12,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    primaryActionBtn: {
        flex: 2,
        backgroundColor: Colors.brand.gold,
        paddingVertical: 14,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    primaryActionBtnText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 14,
        letterSpacing: 1,
    },
    smallActionBtn: {
        flex: 1,
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        paddingVertical: 14,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
    },
    smallActionBtnText: {
        fontWeight: 'bold',
        fontSize: 12,
        letterSpacing: 0.5,
    },
    reservesHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        gap: 12,
        opacity: 0.6,
        marginTop: 4,
    },
    reservesLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#fff',
        opacity: 0.2,
    },
    reservesTitle: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1.5,
    },
});
